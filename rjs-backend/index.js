const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(bodyParser.json());

// static uploads
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// Multer setup for PDF uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + '-' + Math.round(Math.random()*1e9);
    const safe = file.originalname.replace(/\s+/g, '_');
    cb(null, unique + '-' + safe);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: function (req, file, cb) {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files allowed'));
    }
    cb(null, true);
  }
});

// simple persistence file
const DB_FILE = path.join(__dirname, 'submissions.json');
function readDB() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}
function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ----------------- Auth endpoints -----------------
app.post('/api/auth/login', (req, res) => {
  const { email } = req.body || {};
  // Demo auth: always succeeds and returns demo-token
  const user = { id: 1, name: 'Demo User', email: email || 'demo@example.com', role: 'AUTHOR' };
  res.json({ token: 'demo-token', user });
});

app.post('/api/auth/signup', (req, res) => {
  const { email, name } = req.body || {};
  const user = { id: 2, name: name || 'New User', email: email || 'new@example.com', role: 'AUTHOR' };
  res.status(201).json({ token: 'demo-token', user });
});

app.get('/api/users/me', (req, res) => {
  // Accept demo-token in Authorization header or return demo user
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7);
    if (token === 'demo-token') {
      return res.json({ id: 1, name: 'Demo User', email: 'demo@example.com', role: 'AUTHOR' });
    }
  }
  // fallback
  res.status(200).json({ id: 1, name: 'Demo User', email: 'demo@example.com', role: 'AUTHOR' });
});

// ----------------- Submissions CRUD -----------------
app.get('/api/submissions', (req, res) => {
  const items = readDB();
  res.json(items);
});

app.get('/api/submissions/:id', (req, res) => {
  const items = readDB();
  const id = Number(req.params.id);
  const item = items.find(s => s.id === id);
  if (!item) return res.status(404).json({ message: 'Not found' });
  res.json(item);
});

app.post('/api/submissions', upload.single('file'), (req, res) => {
  try {
    const body = req.body || {};
    const file = req.file;
    const items = readDB();
    const id = items.length ? Math.max(...items.map(i=>i.id)) + 1 : 1;
    const submission = {
      id,
      title: body.title || '',
      abstract: body.abstract || '',
      authors: body.authors ? body.authors.split(',').map(s=>s.trim()) : [],
      status: body.status || 'SUBMITTED',
      keywords: body.keywords ? body.keywords.split(',').map(s=>s.trim()) : [],
      fileUrl: file ? `/uploads/${file.filename}` : null,
      createdAt: new Date().toISOString()
    };
    items.push(submission);
    writeDB(items);
    res.status(201).json(submission);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/submissions/:id', upload.single('file'), (req, res) => {
  const id = Number(req.params.id);
  const items = readDB();
  const idx = items.findIndex(i => i.id === id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });
  const body = req.body || {};
  const file = req.file;
  const updated = Object.assign({}, items[idx], {
    title: body.title !== undefined ? body.title : items[idx].title,
    abstract: body.abstract !== undefined ? body.abstract : items[idx].abstract,
    authors: body.authors ? body.authors.split(',').map(s=>s.trim()) : items[idx].authors,
    status: body.status !== undefined ? body.status : items[idx].status,
    keywords: body.keywords ? body.keywords.split(',').map(s=>s.trim()) : items[idx].keywords,
    fileUrl: file ? `/uploads/${file.filename}` : items[idx].fileUrl,
    updatedAt: new Date().toISOString()
  });
  items[idx] = updated;
  writeDB(items);
  res.json(updated);
});

app.delete('/api/submissions/:id', (req, res) => {
  const id = Number(req.params.id);
  let items = readDB();
  const idx = items.findIndex(i => i.id === id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });
  const removed = items.splice(idx,1)[0];
  writeDB(items);
  res.json({ message: 'Deleted', removed });
});

// serve uploads
app.use('/uploads', express.static(UPLOAD_DIR));

// respond to GET /api so root /api doesn't return "Cannot GET /api"
app.get('/api', (req, res) => {
  res.json({
    status: 'ok',
    message: 'API root — use /api/health or endpoints like /api/submissions'
  });
});

// health
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// global error handler for multer/file errors and others
app.use((err, req, res, next) => {
  console.error('ERROR:', err && err.message ? err.message : err);
  if (err && err.message && err.message.includes('Only PDF')) {
    return res.status(400).json({ message: err.message });
  }
  res.status(500).json({ message: err && err.message ? err.message : 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
