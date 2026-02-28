const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../middleware/activityLog');

const router = express.Router();

router.use(auth);

router.get('/me', (req, res) => {
  res.json(req.user);
});

router.patch('/me', (req, res) => {
  const { name, department, phone } = req.body;
  db.prepare('UPDATE users SET name = COALESCE(?, name), department = COALESCE(?, department), phone = COALESCE(?, phone) WHERE id = ?')
    .run(name, department, phone, req.user.id);
  const updated = db.prepare('SELECT id, email, name, role, department, phone, createdAt FROM users WHERE id = ?').get(req.user.id);
  res.json(updated);
});

router.get('/employees', requireRole('it_staff', 'admin'), (req, res) => {
  const users = db.prepare(
    'SELECT id, email, name, department FROM users WHERE role = ? ORDER BY name'
  ).all('employee');
  res.json(users);
});

router.use(requireRole('admin'));

router.get('/', (req, res) => {
  const users = db.prepare(
    'SELECT id, email, name, role, department, phone, createdAt FROM users ORDER BY createdAt DESC'
  ).all();
  res.json(users);
});

router.post('/', (req, res) => {
  const { email, password, name, role, department, phone } = req.body;
  if (!email || !password || !name || !role) {
    return res.status(400).json({ error: 'Email, password, name and role are required' });
  }
  const r = role === 'Admin' ? 'admin' : role === 'IT Staff' ? 'it_staff' : 'employee';
  const passwordHash = bcrypt.hashSync(password, 10);
  try {
    const result = db.prepare(
      'INSERT INTO users (email, passwordHash, name, role, department, phone) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(email, passwordHash, name, r, department || null, phone || null);
    logActivity(req.user.id, 'user_create', 'users', result.lastInsertRowid);
    const user = db.prepare('SELECT id, email, name, role, department, phone, createdAt FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(user);
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(400).json({ error: 'Email already exists' });
    throw e;
  }
});

router.get('/:id', (req, res) => {
  const user = db.prepare('SELECT id, email, name, role, department, phone, createdAt FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

router.patch('/:id', (req, res) => {
  const { name, role, department, phone, password } = req.body;
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const r = role ? (role === 'Admin' ? 'admin' : role === 'IT Staff' ? 'it_staff' : 'employee') : undefined;
  if (password) {
    const passwordHash = bcrypt.hashSync(password, 10);
    db.prepare('UPDATE users SET passwordHash = ?, name = COALESCE(?, name), role = COALESCE(?, role), department = COALESCE(?, department), phone = COALESCE(?, phone) WHERE id = ?')
      .run(passwordHash, name, r, department, phone, req.params.id);
  } else {
    db.prepare('UPDATE users SET name = COALESCE(?, name), role = COALESCE(?, role), department = COALESCE(?, department), phone = COALESCE(?, phone) WHERE id = ?')
      .run(name, r, department, phone, req.params.id);
  }
  logActivity(req.user.id, 'user_update', 'users', parseInt(req.params.id, 10));
  const updated = db.prepare('SELECT id, email, name, role, department, phone, createdAt FROM users WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (parseInt(req.params.id, 10) === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  logActivity(req.user.id, 'user_delete', 'users', parseInt(req.params.id, 10));
  res.status(204).send();
});

module.exports = router;
