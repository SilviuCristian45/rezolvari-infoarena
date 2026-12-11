import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import staticFiles from '@fastify/static';
import multipart from '@fastify/multipart';
import { db } from './db.js';
import { authRoutes, bootstrapAdmin, initializeDemoAccounts } from './auth.js';
import { adminRoutes, canEdit } from './admin.js';
import { lessonRoutes } from './lessons.js';

const { JWT_SECRET, HOST, PORT, TRUST_PROXY } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Configurează JWT_SECRET cu minimum 32 de caractere.');

const app = Fastify({
  logger: true,
  trustProxy: TRUST_PROXY === 'true' ? '127.0.0.1' : false,
  bodyLimit: 16384
});
await app.register(cookie);
await app.register(jwt, { secret: JWT_SECRET, cookie: { cookieName: 'session' } });
await app.register(rateLimit, { global: false, keyGenerator: request => request.ip });
await app.register(multipart, { limits: { fileSize: 2 * 1024 * 1024, files: 1, parts: 1 } });
await app.register(staticFiles, {
  root: fileURLToPath(new URL('../public/', import.meta.url)),
  serve: false
});

app.addHook('onRequest', async (request, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  if (request.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
  const site = request.headers['sec-fetch-site'];
  if (request.method !== 'GET' && request.method !== 'HEAD' && site === 'cross-site') {
    return reply.code(403).send({ message: 'Cererea trebuie trimisă din platformă.' });
  }
});
app.setErrorHandler((error, request, reply) => {
  const status = error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
  if (status === 500) request.log.error(error);
  const message = {
    400: 'Verifică datele introduse.',
    413: 'Fișierul sau cererea depășește limita permisă (2 MB pentru imagini).',
    429: 'Ai trimis prea multe cereri. Încearcă din nou peste un minut.',
    500: 'A apărut o eroare pe server.'
  }[status] ?? 'Cererea nu poate fi procesată.';
  reply.code(status).send({ message });
});
app.setNotFoundHandler((_request, reply) => reply.code(404).send({ message: 'Pagina nu există.' }));

for (const directory of ['css', 'js', 'images']) {
  app.get('/' + directory + '/*', (request, reply) => {
    if (directory === 'images') reply.header('Content-Security-Policy', "default-src 'none'; sandbox");
    return reply.sendFile(directory + '/' + request.params['*']);
  });
}
authRoutes(app);
await adminRoutes(app);
lessonRoutes(app);

app.get('/api/problems', {
  schema: { querystring: { type: 'object', properties: {
    difficulty: { enum: ['incepator', 'intermediar', 'avansat'] },
    q: { type: 'string', maxLength: 100 },
    curriculum: { enum: ['all', 'ix', 'x', 'xi', 'oji-oni', 'Toate', 'Clasa a IX-a', 'Clasa a X-a', 'Clasa a XI-a', 'OJI / ONI'] },
    include_code: { type: 'boolean' }
  } } }
}, async request => {
  const { difficulty, q, include_code, curriculum } = request.query;
  const patterns = { ix: '^Clasa a IX-a', x: '^Clasa a X-a', xi: '^Clasa a XI-a',
    'oji-oni': '(^|[^[:alpha:]])(OJI|ONI)([^[:alpha:]]|$)' };
  const aliases = { 'Clasa a IX-a': 'ix', 'Clasa a X-a': 'x', 'Clasa a XI-a': 'xi', 'OJI / ONI': 'oji-oni' };
  const [list, counts] = await Promise.all([
    db.query(`SELECT p.slug, p.title, p.category, p.difficulty_level, p.difficulty_stars, p.curriculum_tag, a.summary,
      CASE WHEN $3::boolean THEN a.python_code END AS python_code
      FROM problems p JOIN articles a ON a.problem_id = p.id
      WHERE ($1::text IS NULL OR p.difficulty_level = $1)
      AND ($2::text IS NULL OR strpos(lower(concat_ws(' ', p.title, p.slug, p.category, p.curriculum_tag)), lower($2)) > 0)
      AND ($4::text IS NULL OR p.curriculum_tag ~* $4)
      ORDER BY p.id`, [difficulty ?? null, q?.trim() || null, include_code ?? false, patterns[aliases[curriculum] ?? curriculum] ?? null]),
    db.query(`SELECT (SELECT count(*)::int FROM articles) AS solutions,
      (SELECT count(*)::int FROM users WHERE is_verified_teacher) AS teachers,
      (SELECT count(*)::int FROM users) AS members,
      (SELECT COALESCE(array_agg(p.slug), ARRAY[]::text[]) FROM problems p JOIN articles a ON a.problem_id = p.id
        WHERE a.visualizer_type <> 'none') AS learning_slugs`)
  ]);
  const { learning_slugs, ...stats } = counts.rows[0];
  return { problems: list.rows, stats, learning_slugs };
});

app.get('/api/problems/:slug', {
  schema: { querystring: { type: 'object', properties: { include_code: { type: 'boolean' } } } }
}, async (request, reply) => {
  const { rows } = await db.query(`SELECT p.*, to_jsonb(a) - 'cpp_code' - 'python_code' - 'cpp_school_code'
    || jsonb_build_object('python_code', CASE WHEN $2::boolean THEN a.python_code END,
      'cpp_school_code', CASE WHEN $2::boolean THEN a.cpp_school_code END) AS article,
    jsonb_build_object('username',u.username,'is_verified_teacher',u.is_verified_teacher) AS author
    FROM problems p JOIN articles a ON a.problem_id = p.id JOIN users u ON u.id = a.author_id
    WHERE p.slug = $1`, [request.params.slug, request.query.include_code ?? false]);
  if (!rows.length) return reply.code(404).send({ message: 'Problema nu există.' });
  const result = await db.query(`SELECT c.*, u.username, u.is_verified_teacher
    FROM comments c JOIN users u ON u.id = c.user_id WHERE c.problem_id = $1
    ORDER BY c.is_pinned_by_teacher DESC, c.created_at, c.id`, [rows[0].id]);
  return { problem: rows[0], comments: result.rows };
});

app.get('/api/problems/:slug/code', async (request, reply) => {
  const { rows } = await db.query(`SELECT a.cpp_school_code, a.cpp_code, a.python_code FROM articles a
    JOIN problems p ON p.id = a.problem_id WHERE p.slug = $1`, [request.params.slug]);
  return rows[0] ?? reply.code(404).send({ message: 'Problema nu există.' });
});

app.post('/api/problems/:slug/comments', {
  preHandler: app.authenticate,
  config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  schema: { body: { type: 'object', required: ['content'], properties: {
    content: { type: 'string', minLength: 1, maxLength: 2000 },
    parent_id: { type: 'integer', minimum: 1, maximum: 2147483647 }
  } } }
}, async (request, reply) => {
  const { content, parent_id } = request.body;
  if (!content.trim()) return reply.code(400).send({ message: 'Scrie un comentariu.' });
  try {
    const { rows } = await db.query(`INSERT INTO comments (problem_id,user_id,content,parent_id)
      SELECT id,$2,$3,$4 FROM problems WHERE slug = $1 RETURNING id`,
    [request.params.slug, request.account.id, content.trim(), parent_id ?? null]);
    if (!rows.length) return reply.code(404).send({ message: 'Problema nu există.' });
    return reply.code(201).send(rows[0]);
  } catch (error) {
    if (error.code !== '23503') throw error;
    return reply.code(400).send({ message: 'Comentariul părinte nu aparține acestei probleme.' });
  }
});

const commentParams = { type: 'object', properties: { id: { type: 'integer', minimum: 1, maximum: 2147483647 } } };
app.patch('/api/comments/:id/pin', {
  preHandler: app.authenticate,
  schema: { params: commentParams, body: { type: 'object', required: ['pinned'], properties: {
    pinned: { type: 'boolean' }
  } } }
}, async (request, reply) => {
  if (!canEdit(request.account)) {
    return reply.code(403).send({ message: 'Fixarea este disponibilă profesorilor verificați și administratorilor.' });
  }
  const { rows } = await db.query('UPDATE comments SET is_pinned_by_teacher = $2 WHERE id = $1 RETURNING id, is_pinned_by_teacher',
    [request.params.id, request.body.pinned]);
  if (!rows.length) return reply.code(404).send({ message: 'Comentariul nu există.' });
  return rows[0];
});

app.post('/api/comments/:id/upvote', {
  preHandler: app.authenticate, schema: { params: commentParams }
}, async (request, reply) => {
  const { rows } = await db.query(`WITH vote AS (
    INSERT INTO comment_votes (comment_id,user_id)
    SELECT id,$2 FROM comments WHERE id = $1 ON CONFLICT DO NOTHING RETURNING comment_id
  ), updated AS (
    UPDATE comments SET upvotes = upvotes + 1 WHERE id IN (SELECT comment_id FROM vote) RETURNING upvotes
  )
  SELECT upvotes, true AS added FROM updated
  UNION ALL
  SELECT upvotes, false FROM comments WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM updated)`,
  [request.params.id, request.account.id]);
  if (!rows.length) return reply.code(404).send({ message: 'Comentariul nu există.' });
  return rows[0];
});

const template = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function siteOrigin(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) throw new Error('SITE_URL trebuie să fie o origine HTTP sau HTTPS.');
  return url.origin;
}
const siteURL = process.env.SITE_URL ? siteOrigin(process.env.SITE_URL) : undefined;
const publicOrigin = request => siteURL ?? siteOrigin(request.protocol + '://' + request.headers.host);

app.get('/sitemap.xml', async (request, reply) => {
  const origin = publicOrigin(request);
  const { rows } = await db.query(`SELECT '/problema/' AS prefix, p.slug, a.updated_at FROM problems p
    JOIN articles a ON a.problem_id = p.id
    UNION ALL SELECT '/lectie/', slug, updated_at FROM lessons ORDER BY prefix, slug`);
  const entries = rows.map(({ prefix, slug, updated_at }) =>
    '  <url><loc>' + escapeHTML(origin + prefix + encodeURIComponent(slug)) + '</loc>'
    + (updated_at ? '<lastmod>' + updated_at.toISOString() + '</lastmod>' : '') + '</url>');
  return reply.type('application/xml; charset=utf-8').send(
    ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>' + escapeHTML(origin + '/') + '</loc></url>',
      '  <url><loc>' + escapeHTML(origin + '/lectii') + '</loc></url>', ...entries, '</urlset>', ''].join('\n'));
});

app.get('/robots.txt', async (request, reply) => reply.type('text/plain; charset=utf-8').send(
  ['User-agent: *', 'Disallow: /admin', 'Disallow: /editor', 'Disallow: /api/',
    'Sitemap: ' + publicOrigin(request) + '/sitemap.xml', ''].join('\n')));

function pageHTML(reply, title, description) {
  return reply.type('text/html; charset=utf-8').send(template
    .replace('{{TITLE}}', () => escapeHTML(title))
    .replace('{{DESCRIPTION}}', () => escapeHTML(description)));
}

async function page(request, reply) {
  const slug = request.params.slug;
  const { rows } = await db.query(`SELECT p.title, a.summary FROM problems p JOIN articles a ON a.problem_id = p.id
    WHERE ($1::text IS NULL OR p.slug = $1) ORDER BY p.id LIMIT 1`, [slug ?? null]);
  const title = rows.length ? rows[0].title + ' | rezolvări infoarena' : 'Rezolvări infoarena';
  const description = rows[0]?.summary ?? 'Rezolvări explicate, simulatoare și discuții de informatică.';
  if (slug && !rows.length) reply.code(404);
  return pageHTML(reply, title, description);
}
app.get('/', page);
app.get('/problema/:slug', page);
app.get('/lectii', async (_request, reply) => pageHTML(reply, 'Lecții de la clasă (IX–XII) | rezolvări infoarena',
  'Lecții de informatică pentru clasele IX–XII, cu exemple C++, Python și SQL și exerciții Infoarena.'));
app.get('/lectie/:slug', async (request, reply) => {
  const { rows: [lesson] } = await db.query('SELECT title, summary FROM lessons WHERE slug = $1', [request.params.slug]);
  if (!lesson) reply.code(404);
  return pageHTML(reply, (lesson?.title ?? 'Lecție indisponibilă') + ' | rezolvări infoarena',
    lesson?.summary || 'Lecții de informatică pentru clasele IX–XII.');
});
app.addHook('onClose', () => db.end());

try {
  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  const python = await readFile(new URL('../migrations/python-backfill.sql', import.meta.url), 'utf8');
  const school = await readFile(new URL('../migrations/cpp-school.sql', import.meta.url), 'utf8');
  await db.query("BEGIN; SELECT pg_advisory_xact_lock(928421);\n" + schema + "\n" + python + "\n" + school + "\nCOMMIT;");
  await bootstrapAdmin(app.log);
  await initializeDemoAccounts();
  await app.listen({ host: HOST || '127.0.0.1', port: Number(PORT || 3001) });
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => { void app.close(); });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
