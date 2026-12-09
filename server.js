
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const OWNER_PASSWORD = process.env.OWNER_PASSWORD;

if (!OWNER_PASSWORD) {
  throw new Error('OWNER_PASSWORD environment variable is required');
}

const passwordHash = bcrypt.hashSync(OWNER_PASSWORD, 12);
const sessions = new Map();

app.get('/api/status', (req, res) => {
  res.json({ status: 'online', project: 'NEXORA' });
});

app.post('/api/login', async (req, res) => {
  const { password } = req.body || {};

  if (typeof password !== 'string' ||
      !await bcrypt.compare(password, passwordHash)) {
    return res.status(401).json({ error: 'Invalid password' });
  }

  res.json({ success: true });
});

app.get('/api/owner/check', (req, res) => {
  res.status(401).json({ error: 'Authentication setup required' });
});

app.get('/api/locations', (req, res) => {
  res.status(401).json({ error: 'Authentication required' });
});

app.post('/api/share/start', (req, res) => {
  const id = require('crypto').randomUUID();
  sessions.set(id, {
    id,
    latitude: null,
    longitude: null,
    accuracy: null,
    startedAt: Date.now(),
    updatedAt: Date.now()
  });
  res.json({ success: true, sessionId: id });
});

app.post('/api/share/update', (req, res) => {
  res.status(401).json({ error: 'Session storage setup required' });
});

app.post('/api/share/stop', (req, res) => {
  res.json({ success: true });
});

module.exports = app;
