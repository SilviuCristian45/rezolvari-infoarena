import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.js';

const derive = promisify(scrypt);
const demoUsers = ['prof_popescu', 'andrei_ix'];
const publicFields = 'id, username, role, is_verified_teacher, bio, is_active, last_login_at';
const accountFields = publicFields + ', token_version';
const cookie = {
  path: '/', httpOnly: true, sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production'
};
export const sessionSettings = {
  session_ttl_hours: { max: 720, seconds: 3600 },
  remember_session_ttl_days: { max: 90, seconds: 86400 }
};
export const credentials = {
  username: { type: 'string', pattern: '^[a-zA-Z0-9_]{3,32}$' },
  password: { type: 'string', minLength: 8, maxLength: 128 },
  email: { type: 'string', format: 'email', maxLength: 254 }
};
export const randomPassword = () => randomBytes(24).toString('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}

export async function bootstrapAdmin(log) {
  const client = await db.connect();
  let generated;
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    // Versiunile anterioare puteau lăsa un admin demo fără parolă inițializată.
    const { rows } = await client.query(
      "SELECT id, username, email, password_hash FROM users WHERE role = 'admin' ORDER BY id"
    );
    const legacy = rows.find(row => row.username === 'admin' && row.email === 'admin@example.invalid'
      && row.password_hash === 'demo-pending');
    if (!rows.some(row => row !== legacy)) {
      const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      const email = (process.env.ADMIN_EMAIL || 'admin@rezolvari-infoarena.ro').trim().toLowerCase();
      const production = process.env.NODE_ENV === 'production';
      generated = production && !process.env.ADMIN_PASSWORD ? randomPassword() : undefined;
      const password = process.env.ADMIN_PASSWORD || generated || 'infoarena123';
      if (!/^[a-z0-9_]{3,32}$/.test(username) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || password.length < 8 || password.length > 128) {
        throw new Error('Configurația ADMIN_USERNAME, ADMIN_EMAIL sau ADMIN_PASSWORD este invalidă.');
      }
      const hash = await hashPassword(password);
      if (legacy) {
        await client.query(`UPDATE users SET username=$1, email=$2, password_hash=$3,
          is_active=true, is_verified_teacher=true, token_version=token_version+1 WHERE id=$4`,
        [username, email, hash, legacy.id]);
      } else {
        await client.query(`INSERT INTO users (username,email,password_hash,role,is_verified_teacher,is_active)
          VALUES ($1,$2,$3,'admin',true,true)`, [username, email, hash]);
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new Error('Contul ADMIN_USERNAME sau ADMIN_EMAIL există deja. Alege date distincte pentru administrator.');
    throw error;
  } finally { client.release(); }
  if (generated) log.warn({ adminPassword: generated }, 'Parola administratorului a fost generată la inițializare.');
}

export async function initializeDemoAccounts() {
  if (process.env.ENABLE_DEMO_ACCOUNTS !== 'true') return;
  for (const username of demoUsers) {
    await db.query(
      "UPDATE users SET password_hash = $1 WHERE username = $2 AND email = $3 AND password_hash = 'demo-pending'",
      [await hashPassword('infoarena123'), username, username + '@example.invalid']
    );
  }
}

function demoDisabled(user) {
  return ['prof_popescu', 'andrei_ix', 'admin'].includes(user.username)
    && user.email === user.username + '@example.invalid' && process.env.ENABLE_DEMO_ACCOUNTS !== 'true';
}

export function authRoutes(app) {
  app.decorateRequest('account', null);
  app.decorate('optionalAuth', async (request, reply) => {
    if (!request.cookies.session) return;
    let claims;
    try { claims = await request.jwtVerify({ onlyCookie: true }); } catch {}
    if (claims && /^\d{1,10}$/.test(claims.sub) && Number(claims.sub) <= 2147483647 && Number.isInteger(claims.tv)) {
      const { rows } = await db.query('SELECT ' + accountFields + ', email FROM users WHERE id = $1', [claims.sub]);
      const row = rows[0];
      if (row?.is_active && row.token_version === claims.tv && !demoDisabled(row)) {
        const { email, token_version, ...account } = row;
        request.account = account;
        return;
      }
    }
    reply.clearCookie('session', cookie);
  });
  const requireAuth = async (request, reply) => {
    await app.optionalAuth(request, reply);
    if (!request.account) return reply.code(401).send({ message: 'Sesiunea a expirat. Autentifică-te pentru a continua.' });
  };
  app.decorate('requireAuth', requireAuth);
  app.decorate('authenticate', requireAuth);

  async function session(reply, row, remember) {
    const key = remember ? 'remember_session_ttl_days' : 'session_ttl_hours';
    const { rows } = await db.query('SELECT value FROM app_settings WHERE key = $1', [key]);
    const maxAge = Number(rows[0].value) * sessionSettings[key].seconds;
    const { token_version, ...user } = row;
    const token = app.jwt.sign({ sub: String(user.id), tv: token_version }, { expiresIn: maxAge });
    return reply.setCookie('session', token, { ...cookie, maxAge }).send({ user });
  }

  const { username, password, email } = credentials;
  const options = properties => ({
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', required: Object.keys(properties), properties: {
      ...properties, remember: { type: 'boolean' }
    } } }
  });

  app.post('/api/auth/register', options({ username, email, password }), async (request, reply) => {
    const body = request.body;
    try {
      const { rows } = await db.query(
        'INSERT INTO users (username,email,password_hash,last_login_at) VALUES ($1,$2,$3,now()) RETURNING ' + accountFields,
        [body.username.toLowerCase(), body.email.toLowerCase(), await hashPassword(body.password)]
      );
      return session(reply.code(201), rows[0], body.remember);
    } catch (error) {
      if (error.code !== '23505') throw error;
      return reply.code(409).send({ message: 'Numele de utilizator sau adresa există deja.' });
    }
  });

  app.post('/api/auth/login', options({ username, password }), async (request, reply) => {
    const { rows } = await db.query('SELECT id, username, email, password_hash, is_active, token_version FROM users WHERE username = $1',
      [request.body.username.toLowerCase()]);
    const user = rows[0];
    const stored = user?.password_hash;
    const [salt, expected] = /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(stored)
      ? stored.split(':') : ['0'.repeat(32), '0'.repeat(128)];
    const candidate = await derive(request.body.password, salt, 64);
    const matches = timingSafeEqual(candidate, Buffer.from(expected, 'hex'));
    const denied = () => reply.code(401).send({ message: 'Date de autentificare incorecte sau cont blocat.' });
    if (!matches || !user?.is_active || demoDisabled(user)) return denied();
    const update = await db.query(`UPDATE users SET last_login_at = now()
      WHERE id = $1 AND is_active AND token_version = $2 AND password_hash = $3 RETURNING ` + accountFields,
    [user.id, user.token_version, stored]);
    if (!update.rowCount) return denied();
    return session(reply, update.rows[0], request.body.remember);
  });

  app.post('/api/auth/logout', async (_request, reply) => reply.clearCookie('session', cookie).code(204).send());
  app.get('/api/auth/me', { preHandler: app.requireAuth }, async request => ({ user: request.account }));
}
