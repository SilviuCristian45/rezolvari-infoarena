import { db } from './db.js';

const slugField = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{0,119}$' };
const gradeField = { enum: ['IX', 'X', 'XI', 'XII'] };
const paramSchema = { type: 'object', properties: { slug: slugField } };
const text = (maxLength, minLength = 0) => ({ type: 'string', minLength, maxLength });
const fields = {
  slug: slugField, grade: gradeField, unit_order: { type: 'integer', minimum: 1, maximum: 1000 },
  unit_title: text(180, 1), title: text(200, 1), summary: text(350),
  content_html: text(65000, 1), python_code: text(65000), cpp_school_code: text(65000),
  cpp_stl_code: text(65000), sample_input: text(8000), related_problem_slugs: text(2000),
  sql_schema: text(65000), sql_code: text(65000)
};
const columns = Object.keys(fields);
const required = ['slug', 'grade', 'unit_order', 'unit_title', 'title', 'content_html'];
const notFound = reply => reply.code(404).send({ message: 'Lecția nu există.' });

const splitSlugs = value => [...new Set((value ?? '').split(',').map(slug => slug.trim()).filter(Boolean))];

export function lessonRoutes(app) {
  app.get('/api/lessons', { schema: { querystring: { type: 'object', properties: {
    grade: gradeField, q: text(100)
  } } } }, async request => {
    const { grade, q } = request.query;
    const { rows } = await db.query(`SELECT slug, grade, unit_order, unit_title, title, summary FROM lessons
      WHERE ($1::text IS NULL OR grade=$1)
      AND ($2::text IS NULL OR strpos(lower(concat_ws(' ',title,unit_title,summary,slug)),lower($2))>0)
      ORDER BY CASE grade WHEN 'IX' THEN 1 WHEN 'X' THEN 2 WHEN 'XI' THEN 3 ELSE 4 END, unit_order, id`, [grade ?? null, q?.trim() || null]);
    const grouped = new Map();
    for (const { grade, unit_order, unit_title, ...lesson } of rows) {
      if (!grouped.has(grade)) grouped.set(grade, new Map());
      const units = grouped.get(grade);
      const key = unit_order + ':' + unit_title;
      if (!units.has(key)) units.set(key, { unit_order, unit_title, lessons: [] });
      units.get(key).lessons.push(lesson);
    }
    return { total: rows.length, grades: Array.from(grouped, ([grade, units]) => ({ grade, units: [...units.values()] })) };
  });

  app.get('/api/lessons/:slug', { schema: { params: paramSchema } }, async (request, reply) => {
    const { rows: [lesson] } = await db.query('SELECT * FROM lessons WHERE slug = $1', [request.params.slug]);
    if (!lesson) return notFound(reply);
    const slugs = splitSlugs(lesson.related_problem_slugs);
    let problems = [];
    if (slugs.length) {
      const { rows } = await db.query(`SELECT p.slug, p.title, p.infoarena_url FROM problems p
        JOIN articles a ON a.problem_id=p.id WHERE p.slug = ANY($1::text[]) ORDER BY array_position($1::text[], p.slug)`, [slugs]);
      problems = rows;
    }
    return { lesson, problems };
  });
}

export function lessonEditorRoutes(app, editor, cleanArticle) {
  const write = {
    ...editor, bodyLimit: 1024 * 1024,
    schema: { body: { type: 'object', required, properties: fields } }
  };
  async function save(request, reply) {
    const body = request.body;
    body.content_html = cleanArticle(body.content_html);
    const slugs = splitSlugs(body.related_problem_slugs);
    if (!body.title.trim() || !body.unit_title.trim() || !body.content_html.trim()
      || slugs.some(slug => !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug))) {
      return reply.code(400).send({ message: 'Verifică titlul, unitatea, conținutul și slug-urile problemelor.' });
    }
    if (body.related_problem_slugs !== undefined) body.related_problem_slugs = slugs.join(',');
    const previous = request.params?.slug;
    const values = columns.map(column => body[column] ?? (previous ? null : ''));
    const parameters = columns.map((_, index) => '$' + (index + 1));
    try {
      const { rows } = previous
        ? await db.query('UPDATE lessons SET ' + columns.map((column, i) => column + '=COALESCE(' + parameters[i] + ',' + column + ')').join(',')
          + ', updated_at=now() WHERE slug=$' + (values.length + 1) + ' RETURNING slug', [...values, previous])
        : await db.query('INSERT INTO lessons (' + columns.join(',') + ') VALUES (' + parameters.join(',') + ') RETURNING slug', values);
      return rows.length ? reply.code(previous ? 200 : 201).send(rows[0]) : notFound(reply);
    } catch (issue) {
      if (issue.code === '23505') return reply.code(409).send({ message: 'Slug-ul lecției este deja folosit.' });
      throw issue;
    }
  }
  app.post('/api/admin/lessons', write, save);
  app.put('/api/admin/lessons/:slug', { ...write, schema: { ...write.schema, params: paramSchema } }, save);
  app.delete('/api/admin/lessons/:slug', { ...editor, schema: { params: paramSchema } }, async (request, reply) => {
    const result = await db.query('DELETE FROM lessons WHERE slug=$1', [request.params.slug]);
    return result.rowCount ? reply.code(204).send() : notFound(reply);
  });
}
