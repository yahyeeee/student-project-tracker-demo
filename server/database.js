import { MongoClient } from 'mongodb';

let connection;

function database() {
  if (!connection) {
    connection = connect().catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Missing MONGODB_URI');

  const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || 'student_project_tracker_demo');
    return {
      projects: db.collection('projects'),
      users: db.collection('users'),
      sessions: db.collection('sessions'),
      attempts: db.collection('authAttempts'),
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}

let projectStore;
export function projectsCollection() {
  projectStore ??= database().then(async ({ projects }) => {
    await projects.createIndex({ groupKey: 1, titleKey: 1 }, { unique: true });
    return projects;
  }).catch((error) => {
    projectStore = undefined;
    throw error;
  });
  return projectStore;
}

let authStore;
export function authCollections() {
  authStore ??= database().then(async ({ users, sessions, attempts }) => {
    await Promise.all([
      users.createIndex({ email: 1 }, { unique: true }),
      users.createIndex({ firstLecturer: 1 }, { unique: true, sparse: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]);
    return { users, sessions, attempts };
  }).catch((error) => {
    authStore = undefined;
    throw error;
  });
  return authStore;
}

export function projectKeys(project) {
  const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
  return { groupKey: normalize(project.groupName), titleKey: normalize(project.title) };
}
