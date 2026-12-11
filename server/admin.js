import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import sanitizeHtml from 'sanitize-html';
import { db } from './db.js';
import { adminUserRoutes } from './admin-users.js';
import { lessonEditorRoutes } from './lessons.js';
import { validGraph, lisValues, sortValues, validWindow, validKnapsack, validSegment,
  defaultWindow, defaultKnapsack } from '../public/js/visualizer-models.js';

export const uploadDirectory = fileURLToPath(new URL('../public/images/uploads/', import.meta.url));
const adminPage = new URL('../public/admin.html', import.meta.url);
const slugPattern = '^[a-z0-9][a-z0-9-]{0,79}$';
const slugParams = { type: 'object', properties: { slug: { type: 'string', pattern: slugPattern } } };
const idParams = { type: 'object', properties: { id: { type: 'integer', minimum: 1, maximum: 2147483647 } } };
const text = maxLength => ({ type: 'string', minLength: 1, maxLength, pattern: '\\S' });
const problemFields = {
  slug: { type: 'string', pattern: slugPattern },
  title: text(160),
  infoarena_url: { type: 'string', maxLength: 300, pattern: '^https?://(?:www\\.)?infoarena\\.ro/problema/[a-zA-Z0-9_-]+/?$' },
  io_files: text(120),
  difficulty_level: { enum: ['incepator', 'intermediar', 'avansat'] },
  difficulty_stars: { type: 'integer', minimum: 1, maximum: 5 },
  category: text(120),
  time_limit: text(100),
  memory_limit: text(100),
  time_complexity: text(120),
  memory_complexity: text(120),
  curriculum_tag: { type: 'string', maxLength: 80 }
};
const articleFields = {
  summary: text(350),
  content_html: text(65000),
  cpp_code: text(65000),
  visualizer_type: { enum: ['euclid', 'binary_search', 'sieve', 'bfs_graph', 'dp_lis', 'merge_sort', 'backtracking_perm',
    'dfs_graph', 'dijkstra_graph', 'sliding_deque', 'dp_knapsack', 'mst_graph', 'segment_tree', 'none'] },
  visualizer_config: { type: 'object' },
  python_code: { type: 'string', maxLength: 65000 },
  cpp_school_code: { type: 'string', maxLength: 65000 }
};
const fields = { ...problemFields, ...articleFields };
const optional = ['curriculum_tag', 'python_code', 'cpp_school_code'];
const bodySchema = { type: 'object', required: Object.keys(fields).filter(key => !optional.includes(key)), properties: fields };

function cleanArticle(html) {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'width', 'height'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    exclusiveFilter: frame => frame.tag === 'img' && !/^\/images\/uploads\/[\w.-]+\.(?:png|jpe?g|webp|svg)$/.test(frame.attribs.src ?? '')
  });
}

function validSimulator(type, config) {
  const keys = Object.keys(config);
  if (type === 'sliding_deque') return keys.every(key => ['values', 'k'].includes(key))
    && validWindow(config.values ?? defaultWindow.values, config.k ?? defaultWindow.k);
  if (type === 'dp_knapsack') return keys.every(key => ['items', 'capacity'].includes(key))
    && validKnapsack(config.items ?? defaultKnapsack.items, config.capacity ?? defaultKnapsack.capacity);
  if (type === 'segment_tree') return !keys.length || (keys.every(key => key === 'values') && validSegment(config.values));
  if (type === 'mst_graph') return !keys.length || (config.directed !== true && validGraph(config, true, -1000));
  if (type === 'merge_sort') return keys.every(key => key === 'values') && (config.values === undefined || sortValues(config.values));
  if (type === 'backtracking_perm') return keys.every(key => key === 'n') && [2, 3, 4].includes(config.n ?? 3);
  if (type === 'dfs_graph') return !keys.length || (config.directed !== true && validGraph(config));
  if (type === 'dijkstra_graph') return !keys.length || (config.directed !== false && validGraph(config, true));
  if (type === 'bfs_graph') return !keys.length || validGraph(config);
  if (type === 'dp_lis') return keys.every(key => key === 'values') && (config.values === undefined || lisValues(config.values));
  const number = (value, min, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(value) && value >= min && value <= max;
  if (type === 'none') return keys.length === 0;
  if (type === 'euclid') return keys.every(key => ['a', 'b'].includes(key))
    && number(config.a ?? 8, 0) && number(config.b ?? 12, 0) && ((config.a ?? 8) > 0 || (config.b ?? 12) > 0);
  if (type === 'sieve') return keys.every(key => key === 'n') && number(config.n ?? 30, 2, 100);
  const values = config.values ?? [1, 3, 5];
  return keys.every(key => ['values', 'target', 'query'].includes(key))
    && Array.isArray(values) && values.length >= 1 && values.length <= 32
    && values.every((value, i) => number(value, 1, 2147483647) && (i === 0 || value >= values[i - 1]))
    && number(config.target ?? 3, -2147483648, 2147483647) && number(config.query ?? 0, 0, 2);
}

function argumentsFor(body, shape) {
  return Object.keys(shape).map(key => typeof body[key] === 'string' ? body[key].trim() : body[key] ?? null);
}

async function saveProblem(request, reply) {
  const body = request.body;
  if (!validSimulator(body.visualizer_type, body.visualizer_config)) {
    return reply.code(400).send({ message: 'Configurația JSON nu este validă pentru simulatorul ales.' });
  }
  body.content_html = cleanArticle(body.content_html);
  if (!body.content_html.trim()) return reply.code(400).send({ message: 'Adaugă conținut HTML pentru articol.' });
  const problem = argumentsFor(body, problemFields);
  const article = argumentsFor(body, articleFields);
  const columns = Object.keys(problemFields);
  const placeholders = columns.map((name, i) => name === 'curriculum_tag'
    ? 'COALESCE($' + (i + 1) + ', ' + (request.params?.slug ? 'curriculum_tag' : "''") + ')'
    : '$' + (i + 1));
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const updating = Boolean(request.params?.slug);
    const saved = updating
      ? await client.query('UPDATE problems SET ' + columns.map((name, i) => name + ' = ' + placeholders[i]).join(', ')
        + ' WHERE slug = $' + (problem.length + 1) + ' RETURNING id', [...problem, request.params.slug])
      : await client.query('INSERT INTO problems (' + columns.join(', ') + ') VALUES (' + placeholders.join(', ') + ') RETURNING id', problem);
    if (!saved.rowCount) {
      await client.query('ROLLBACK');
      return reply.code(404).send({ message: 'Problema nu există.' });
    }
    await client.query(`INSERT INTO articles
      (problem_id, author_id, summary, content_html, cpp_code, visualizer_type, visualizer_config, python_code, cpp_school_code)
      VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::text,''),COALESCE($9::text,''))
      ON CONFLICT (problem_id) DO UPDATE SET summary = excluded.summary,
      content_html = excluded.content_html, cpp_code = excluded.cpp_code,
      visualizer_type = excluded.visualizer_type, visualizer_config = excluded.visualizer_config,
      python_code = COALESCE($8::text, articles.python_code),
      cpp_school_code = COALESCE($9::text, articles.cpp_school_code),
      updated_at = now()`, [saved.rows[0].id, request.account.id, ...article]);
    await client.query('COMMIT');
    return reply.code(updating ? 200 : 201).send({ slug: body.slug });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return reply.code(409).send({ message: 'Slug-ul este deja folosit.' });
    throw error;
  } finally {
    client.release();
  }
}

function cleanSvg(buffer) {
  const input = buffer.toString('utf8').trim();
  if (!/^<svg[\s>]/i.test(input.replace(/^<\?xml[^?]*\?>\s*/i, '')) || !/<\/svg>$/i.test(input)) return null;
  const output = sanitizeHtml(input, {
    parser: { lowerCaseTags: false, lowerCaseAttributeNames: false },
    allowedTags: ['svg', 'g', 'title', 'desc', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan'],
    allowedAttributes: { svg: ['viewBox', 'width', 'height'], '*': [
      'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points',
      'fill', 'stroke', 'stroke-width', 'font-size', 'text-anchor', 'transform', 'opacity'
    ] }
  });
  return /^<svg[\s>]/.test(output) ? Buffer.from(output.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"')) : null;
}

function safeImage(extension, buffer) {
  if (extension === '.svg') return cleanSvg(buffer);
  if (extension === '.png' && buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return buffer;
  if (['.jpg', '.jpeg'].includes(extension) && buffer.subarray(0, 3).toString('hex') === 'ffd8ff') return buffer;
  if (extension === '.webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return buffer;
  return null;
}

export const canEdit = account => account?.role === 'admin' || account?.is_verified_teacher === true;
async function requireAdminOrTeacher(request, reply) {
  if (!canEdit(request.account)) return reply.code(403).send({ message: 'Editorul este disponibil profesorilor verificați și administratorilor.' });
}
async function requireAdmin(request, reply) {
  if (request.account?.role !== 'admin') return reply.code(403).send({ message: 'Acțiunea este disponibilă administratorilor.' });
}

export async function adminRoutes(app) {
  await mkdir(uploadDirectory, { recursive: true });
  const editor = { preHandler: [app.authenticate, requireAdminOrTeacher] };
  const admin = { preHandler: [app.authenticate, requireAdmin] };
  const largeBody = 1024 * 1024;
  const page = async (_request, reply) => reply
    .header('Cache-Control', 'no-store').type('text/html; charset=utf-8').send(await readFile(adminPage, 'utf8'));
  app.get('/admin', admin, page);
  app.get('/editor', editor, page);
  adminUserRoutes(app, admin);
  lessonEditorRoutes(app, editor, cleanArticle);
  app.get('/api/admin/problems/:slug', { ...editor, schema: { params: slugParams } }, async (request, reply) => {
    const { rows } = await db.query(`SELECT p.*, a.summary, a.content_html, a.cpp_code, a.cpp_school_code, a.python_code, a.visualizer_type, a.visualizer_config
      FROM problems p JOIN articles a ON p.id = a.problem_id WHERE p.slug = $1`, [request.params.slug]);
    return rows[0] ?? reply.code(404).send({ message: 'Problema nu există.' });
  });
  app.post('/api/admin/problems', { ...editor, bodyLimit: largeBody, schema: { body: bodySchema } }, saveProblem);
  app.put('/api/admin/problems/:slug', {
    ...editor, bodyLimit: largeBody, schema: { params: slugParams, body: bodySchema }
  }, saveProblem);
  app.delete('/api/admin/problems/:slug', { ...admin, schema: { params: slugParams } }, async (request, reply) => {
    const { rowCount } = await db.query('DELETE FROM problems WHERE slug = $1', [request.params.slug]);
    return rowCount ? reply.code(204).send() : reply.code(404).send({ message: 'Problema nu există.' });
  });
  app.post('/api/admin/preview', { ...editor, bodyLimit: largeBody, schema: { body: {
    type: 'object', required: ['content_html'], properties: { content_html: { type: 'string', maxLength: 65000 } }
  } } }, async request => ({ html: cleanArticle(request.body.content_html) }));
  app.post('/api/admin/upload', editor, async (request, reply) => {
    if (!request.isMultipart()) return reply.code(400).send({ message: 'Alege un fișier imagine.' });
    const file = await request.file();
    if (!file) return reply.code(400).send({ message: 'Alege un fișier imagine.' });
    const extension = extname(file.filename).toLowerCase();
    const buffer = await file.toBuffer();
    const safe = safeImage(extension, buffer);
    if (!safe) return reply.code(415).send({ message: 'Imagine invalidă. Formate acceptate: PNG, JPEG, WebP și SVG.' });
    const slug = String(request.query.slug ?? 'diagrama').toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 80) || 'diagrama';
    const name = Date.now() + '-' + slug + '-' + randomUUID() + extension;
    await writeFile(join(uploadDirectory, name), safe, { flag: 'wx' });
    return reply.code(201).send({ url: '/images/uploads/' + name });
  });
  app.patch('/api/admin/users/:id/verify-teacher', {
    ...admin, schema: { params: idParams, body: { type: 'object', properties: { verified: { type: 'boolean' } } } }
  }, async (request, reply) => {
    const { rows } = await db.query(`UPDATE users SET is_verified_teacher = COALESCE($2::boolean, NOT is_verified_teacher)
      WHERE id = $1 AND role = 'teacher' RETURNING id, is_verified_teacher`, [request.params.id, request.body?.verified ?? null]);
    return rows[0] ?? reply.code(404).send({ message: 'Contul de profesor nu există.' });
  });
  app.get('/api/admin/comments', admin, async () => {
    const { rows } = await db.query(`SELECT c.id, c.content, c.created_at, u.username, p.slug, p.title
      FROM comments c JOIN users u ON u.id = c.user_id JOIN problems p ON p.id = c.problem_id
      ORDER BY c.created_at DESC, c.id DESC LIMIT 30`);
    return { comments: rows };
  });
  app.delete('/api/admin/comments/:id', { ...admin, schema: { params: idParams } }, async (request, reply) => {
    const { rowCount } = await db.query('DELETE FROM comments WHERE id = $1', [request.params.id]);
    return rowCount ? reply.code(204).send() : reply.code(404).send({ message: 'Comentariul nu există.' });
  });
}
