import { createHash, randomBytes, scrypt as deriveKey, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { authCollections } from './database.js';

const scrypt = promisify(deriveKey);
const passwordOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const cookieName = 'tracker_session';
const sessionDuration = 8 * 60 * 60 * 1000;
const attemptWindow = 15 * 60 * 1000;
const roles = new Set(['student', 'lecturer']);

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function cookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL), path: '/api' };
}

function sessionId(req) {
  const cookie = req.get('cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return token && /^[\w-]{43}$/.test(token) ? digest(token) : null;
}

function publicUser(user) {
  const { name, email, role } = user;
  return { name, email, role };
}

async function currentUser(req) {
  const id = sessionId(req);
  if (!id) return null;

  const { users, sessions } = await authCollections();
  const session = await sessions.findOne({ _id: id, expiresAt: { $gt: new Date() } });
  return session ? users.findOne({ _id: session.userId }) : null;
}

export function requireRole(...allowed) {
  return async (req, res, next) => {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Sign in to continue.' });
    if (!allowed.includes(user.role)) {
      return res.status(403).json({ error: 'Your account does not have access to this action.' });
    }
    req.user = user;
    next();
  };
}

function setupToken() {
  const token = process.env.LECTURER_SETUP_TOKEN;
  return token?.length >= 32 ? token : null;
}

function getEmail(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

async function limitAttempt(attempts, scope, value, limit) {
  const now = Date.now();
  const bucket = Math.floor(now / attemptWindow);
  const filter = { _id: digest(`${scope}:${bucket}:${value}`) };
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * attemptWindow) } };
  const options = { upsert: true, returnDocument: 'after' };

  let entry;
  try {
    entry = await attempts.findOneAndUpdate(filter, update, options);
  } catch (error) {
    if (error.code !== 11000) throw error;
    entry = await attempts.findOneAndUpdate(filter, update, { returnDocument: 'after' });
  }
  if ((entry?.count ?? limit + 1) > limit) {
    throw Object.assign(new Error('Too many attempts. Please try again in 15 minutes.'), { status: 429 });
  }
}

function requestAddress(req) {
  return (process.env.VERCEL && req.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()) || req.ip || 'unknown';
}

async function signIn(req, res, sessions, user, status = 200) {
  const oldSession = sessionId(req);
  if (oldSession) await sessions.deleteOne({ _id: oldSession });
  const token = randomBytes(32).toString('base64url');
  await sessions.insertOne({ _id: digest(token), userId: user._id, expiresAt: new Date(Date.now() + sessionDuration) });
  res.cookie(cookieName, token, { ...cookieOptions(), maxAge: sessionDuration });
  res.status(status).json({ user: publicUser(user) });
}

export function mountAuth(app) {
  app.get('/api/auth', async (req, res) => {
    const user = await currentUser(req);
    res.json({ user: user ? publicUser(user) : null, lecturerSetup: Boolean(setupToken()) });
  });

  app.post('/api/auth', async (req, res) => {
    const { action, password, role } = req.body ?? {};
    const email = getEmail(req.body);
    if (!email || typeof password !== 'string' || !password || password.length > 128) {
      return res.status(400).json({ error: 'Enter a valid email address and password.' });
    }

    if (action === 'login' && roles.has(role)) {
      const { users, sessions, attempts } = await authCollections();
      await limitAttempt(attempts, 'login-address', requestAddress(req), 180);
      await limitAttempt(attempts, 'login-email', email, 10);

      const user = await users.findOne({ email });
      const salt = user?.salt ?? '00000000000000000000000000000000';
      const savedHash = Buffer.from(user?.passwordHash ?? '0'.repeat(128), 'hex');
      const hash = await scrypt(password, salt, 64, passwordOptions);
      if (!timingSafeEqual(hash, savedHash) || user?.role !== role) {
        return res.status(401).json({ error: 'The email, password, or selected role is incorrect.' });
      }
      return signIn(req, res, sessions, user);
    }

    if (action !== 'register' && action !== 'setupLecturer') {
      return res.status(400).json({ error: 'Choose a valid sign-in action and role.' });
    }
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 80 || password.length < 12) {
      return res.status(400).json({ error: 'Enter a name and a password of at least 12 characters.' });
    }

    const { users, sessions, attempts } = await authCollections();
    await limitAttempt(attempts, 'registration-address', requestAddress(req), 100);
    const lecturer = action === 'setupLecturer';
    if (lecturer) {
      const token = setupToken();
      const supplied = req.body.setupToken;
      if (!token || typeof supplied !== 'string' || !timingSafeEqual(Buffer.from(digest(token)), Buffer.from(digest(supplied)))) {
        return res.status(403).json({ error: 'A valid lecturer setup code is required.' });
      }
      if (await users.findOne({ firstLecturer: true })) {
        return res.status(409).json({ error: 'Lecturer setup is complete. Sign in with the lecturer account.' });
      }
    }

    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scrypt(password, salt, 64, passwordOptions)).toString('hex');
    const user = { email, name, salt, passwordHash, role: lecturer ? 'lecturer' : 'student', createdAt: new Date() };
    if (lecturer) user.firstLecturer = true;

    try {
      const result = await users.insertOne(user);
      user._id = result.insertedId;
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res.status(409).json({ error: lecturer
        ? 'Lecturer setup is complete or that email is already registered.'
        : 'That email is already registered. Sign in to continue.' });
    }
    return signIn(req, res, sessions, user, 201);
  });

  app.delete('/api/auth', async (req, res) => {
    const id = sessionId(req);
    if (id) {
      const { sessions } = await authCollections();
      await sessions.deleteOne({ _id: id });
    }
    res.clearCookie(cookieName, cookieOptions()).status(204).end();
  });
}
