import { db } from './db.js';
import { credentials, hashPassword, randomPassword, sessionSettings } from './auth.js';

const fields = 'id, username, email, role, is_verified_teacher, is_active, token_version, last_login_at, created_at';
const role = { enum: ['student', 'teacher', 'admin'] };
const flag = { type: 'boolean' };
const params = { type: 'object', properties: { id: { type: 'integer', minimum: 1, maximum: 2147483647 } } };
const shape = (properties, required = []) => ({ type: 'object', properties, required });
const missing = reply => reply.code(404).send({ message: 'Contul nu există.' });

async function updateAccount(request, reply) {
  const { id } = request.params;
  const body = request.body;
  if (id === request.account.id && body.is_active === false) {
    return reply.code(409).send({ message: 'Nu îți poți bloca propriul cont.' });
  }
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const { rows } = await client.query(`UPDATE users SET role=COALESCE($2,role),
      is_verified_teacher=COALESCE($3,is_verified_teacher),
      is_active=COALESCE($4,is_active),
      token_version=token_version+CASE WHEN $4::boolean=false AND is_active THEN 1 ELSE 0 END
      WHERE id=$1 RETURNING ` + fields,
    [id, body.role ?? null, body.is_verified_teacher ?? null, body.is_active ?? null]);
    if (rows.length) {
      const remaining = await client.query("SELECT id FROM users WHERE role='admin' AND is_active LIMIT 1");
      if (!remaining.rowCount) {
        await client.query('ROLLBACK');
        return reply.code(409).send({ message: 'Trebuie să rămână cel puțin un administrator activ.' });
      }
    }
    await client.query('COMMIT');
    return rows[0] ?? missing(reply);
  } catch (issue) {
    await client.query('ROLLBACK');
    throw issue;
  } finally { client.release(); }
}

export function adminUserRoutes(app, admin) {
  app.get('/api/admin/users', { ...admin, schema: { querystring: shape({
    q: { type: 'string', maxLength: 100 }, role, filter: { enum: ['pending', 'teachers'] }
  }) } }, async request => {
    const { q, role: selected, filter } = request.query;
    const { rows } = await db.query(`SELECT ${fields} FROM users
      WHERE ($1::text IS NULL OR role=$1)
      AND ($2::text IS NULL OR strpos(lower(username || ' ' || email),lower($2))>0)
      AND ($3::text IS NULL OR role='teacher')
      AND ($3::text IS DISTINCT FROM 'pending' OR NOT is_verified_teacher)
      ORDER BY id`, [selected ?? null, q?.trim() || null, filter ?? null]);
    return { users: rows };
  });

  app.post('/api/admin/users', { ...admin, schema: { body: shape({
    ...credentials, role, is_verified_teacher: flag
  }, ['username', 'email', 'password', 'role']) } }, async (request, reply) => {
    const body = request.body;
    try {
      const { rows } = await db.query(`INSERT INTO users (username,email,password_hash,role,is_verified_teacher)
        VALUES ($1,$2,$3,$4,$5) RETURNING ` + fields,
      [body.username.toLowerCase(), body.email.toLowerCase(), await hashPassword(body.password), body.role, body.is_verified_teacher ?? false]);
      return reply.code(201).send({ user: rows[0] });
    } catch (error) {
      if (error.code !== '23505') throw error;
      return reply.code(409).send({ message: 'Numele de utilizator sau adresa există deja.' });
    }
  });

  app.patch('/api/admin/users/:id', { ...admin, schema: { params, body: shape({
    role, is_verified_teacher: flag, is_active: flag
  }) } }, updateAccount);

  app.post('/api/admin/users/:id/reset-password', { ...admin, schema: { params, body: shape({
    password: credentials.password
  }) } }, async (request, reply) => {
    const generated = request.body?.password === undefined ? randomPassword() : undefined;
    const password = request.body?.password ?? generated;
    const { rows } = await db.query(`UPDATE users SET password_hash=$2, token_version=token_version+1
      WHERE id=$1 RETURNING id, token_version`, [request.params.id, await hashPassword(password)]);
    if (!rows.length) return missing(reply);
    return { ...rows[0], ...(generated ? { password: generated } : {}) };
  });

  app.post('/api/admin/users/:id/revoke-sessions', { ...admin, schema: { params } }, async (request, reply) => {
    const { rows } = await db.query('UPDATE users SET token_version=token_version+1 WHERE id=$1 RETURNING id, token_version',
      [request.params.id]);
    return rows[0] ?? missing(reply);
  });

  app.post('/api/admin/sessions/revoke-all', admin, async (request, reply) => {
    const { includeSelf = false, confirm = false } = request.body ?? {};
    if (typeof includeSelf !== 'boolean' || (includeSelf && confirm !== true)) {
      return reply.code(400).send({ message: 'Confirmă includerea sesiunii tale.' });
    }
    const { rowCount } = await db.query('UPDATE users SET token_version=token_version+1 WHERE $1::boolean OR id<>$2',
      [includeSelf, request.account.id]);
    return { revoked: rowCount };
  });

  app.get('/api/admin/settings', admin, async () => {
    const { rows } = await db.query('SELECT key,value FROM app_settings WHERE key IN ($1,$2)', Object.keys(sessionSettings));
    return Object.fromEntries(rows.map(row => [row.key, Number(row.value)]));
  });
  app.put('/api/admin/settings', admin, async (request, reply) => {
    const values = request.body ?? {};
    for (const [key, { max }] of Object.entries(sessionSettings)) {
      if (!Number.isInteger(values[key]) || values[key] < 1 || values[key] > max) {
        return reply.code(400).send({ message: 'Duratele trebuie să fie numere întregi. Sesiune: 1–720 ore. Ține-mă minte: 1–90 zile.' });
      }
    }
    const { rows } = await db.query(`INSERT INTO app_settings(key,value) VALUES
      ('session_ttl_hours',$1),('remember_session_ttl_days',$2)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now() RETURNING key,value`,
    [String(values.session_ttl_hours), String(values.remember_session_ttl_days)]);
    return Object.fromEntries(rows.map(row => [row.key, Number(row.value)]));
  });
}
