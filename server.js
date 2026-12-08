require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const http = require('http');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const PORT = 3000;

const OWNER_PASSWORD = process.env.OWNER_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (!OWNER_PASSWORD) {
  console.error('ERROR: Set OWNER_PASSWORD before starting the server.');
  process.exit(1);
}

const passwordHash = bcrypt.hashSync(OWNER_PASSWORD, 12);
const locations = new Map();

app.use(express.json({ limit: '20kb' }));
app.use(session({
  name: 'nexora.sid',
secret: SESSION_SECRET,
store: new FileStore({ path: path.join(__dirname, 'sessions'), ttl: 28800, retries: 0 }),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 8
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

function ownerOnly(req, res, next) {
  if (req.session.owner) return next();
  res.status(401).json({ error: 'Owner login required' });
}

app.get('/api/status', (req, res) => {
  res.json({ status: 'online', project: 'NEXORA' });
});

app.post('/api/login', async (req, res) => {
  const password = req.body?.password;
  if (typeof password !== 'string' ||
      !await bcrypt.compare(password, passwordHash)) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  req.session.owner = true;
  res.json({ success: true });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/owner/check', ownerOnly, (req, res) => {
  res.json({ authenticated: true });
});

app.get('/api/locations', ownerOnly, (req, res) => {
  res.json([...locations.values()]);
});

app.post('/api/share/start', (req, res) => {
  const id = crypto.randomUUID();
  locations.set(id, {
    id,
    latitude: null,
    longitude: null,
    accuracy: null,
    startedAt: Date.now(),
    updatedAt: Date.now()
  });
  req.session.shareId = id;
  res.json({ success: true });
});

app.post('/api/share/update', (req, res) => {
  const id = req.session.shareId;
  const item = locations.get(id);
  const { latitude, longitude, accuracy } = req.body || {};

  if (!item) return res.status(400).json({ error: 'Sharing not started' });

  if (
    !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
    !Number.isFinite(longitude) || longitude < -180 || longitude > 180
  ) {
    return res.status(400).json({ error: 'Invalid coordinates' });
  }

  item.latitude = latitude;
  item.longitude = longitude;
  item.accuracy = Number.isFinite(accuracy) ? accuracy : null;
  item.updatedAt = Date.now();

  res.json({ success: true });
});

app.post('/api/share/stop', (req, res) => {
  const id = req.session.shareId;
  if (id) locations.delete(id);
  delete req.session.shareId;
  res.json({ success: true });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`NEXORA running at http://127.0.0.1:${PORT}`);
});
0

