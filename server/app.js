import express from 'express';
import { ObjectId } from 'mongodb';
import { fields, statuses } from '../src/project-fields.js';
import { mountAuth, requireRole } from './auth.js';
import { projectKeys, projectsCollection } from './database.js';

const app = express();

app.disable('x-powered-by');
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Project-Tracker') !== '1') {
    return res.status(403).json({ error: 'The request could not be verified.' });
  }
  next();
}, express.json({ limit: '8kb' }));

mountAuth(app);

function parseProject(body) {
  const project = {};
  for (const { name, label, max } of fields) {
    const value = typeof body?.[name] === 'string' ? body[name].trim() : '';
    if (!value || value.length > max) {
      throw Object.assign(new Error(`${label} must be 1–${max} characters.`), { status: 400 });
    }
    project[name] = value;
  }
  return project;
}

function getProjectId(req) {
  if (typeof req.query.id !== 'string' || !/^[0-9a-f]{24}$/i.test(req.query.id)) {
    throw Object.assign(new Error('Invalid project ID.'), { status: 400 });
  }
  return new ObjectId(req.query.id);
}

function publicProject(document) {
  const { _id, title, groupName, description, status, createdAt, updatedAt } = document;
  return { id: _id.toHexString(), title, groupName, description, status, createdAt, updatedAt };
}

app.get('/api/projects', requireRole('student', 'lecturer'), async (req, res) => {
  const collection = await projectsCollection();
  const projects = await collection.find().sort({ createdAt: -1, _id: -1 }).toArray();
  res.json(projects.map(publicProject));
});

app.post('/api/projects', requireRole('student'), async (req, res) => {
  const project = parseProject(req.body);
  const date = new Date();
  const collection = await projectsCollection();
  const record = { ...project, ...projectKeys(project), submittedBy: req.user._id, status: 'pending', createdAt: date, updatedAt: date };
  const { insertedId } = await collection.insertOne(record);
  res.status(201).json(publicProject({ ...record, _id: insertedId }));
});

app.patch('/api/projects', requireRole('lecturer'), async (req, res) => {
  const _id = getProjectId(req);
  const { status, updatedAt } = req.body ?? {};
  const project = parseProject(req.body);
  if (typeof status !== 'string' || !Object.hasOwn(statuses, status)) {
    return res.status(400).json({ error: 'Choose a valid review status.' });
  }
  if (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))) {
    return res.status(400).json({ error: 'The last saved version is required.' });
  }

  const collection = await projectsCollection();
  const lastUpdated = new Date(updatedAt);
  const nextUpdated = new Date(Math.max(Date.now(), lastUpdated.getTime() + 1));
  const record = await collection.findOneAndUpdate(
    { _id, updatedAt: lastUpdated },
    { $set: { ...project, ...projectKeys(project), status, updatedAt: nextUpdated } },
    { returnDocument: 'after' },
  );
  if (!record) return res.status(409).json({ error: 'This project changed or was removed. Close the form and refresh the board.' });
  res.json(publicProject(record));
});

app.delete('/api/projects', requireRole('lecturer'), async (req, res) => {
  const _id = getProjectId(req);
  const { updatedAt } = req.body ?? {};
  if (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))) {
    return res.status(400).json({ error: 'The last saved version is required.' });
  }
  const collection = await projectsCollection();
  const { deletedCount } = await collection.deleteOne({ _id, updatedAt: new Date(updatedAt) });
  if (!deletedCount) return res.status(409).json({ error: 'This project changed or was removed. Close the form and refresh the board.' });
  res.status(204).end();
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (error.code === 11000) return res.status(409).json({ error: 'This group already submitted that project title.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON request.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if ([400, 429].includes(error.status)) return res.status(error.status).json({ error: error.message });

  console.error('Project Tracker API error:', error.name);
  res.status(503).json({ error: 'The tracker is temporarily unavailable. Please try again.' });
});

export default app;
