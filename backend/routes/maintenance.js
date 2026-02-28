const express = require('express');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../middleware/activityLog');

const router = express.Router();

router.use(auth);
router.use(requireRole('it_staff', 'admin'));

router.get('/', (req, res) => {
  const list = db.prepare(`
    SELECT m.*, a.assetId as assetCode, a.name as assetName
    FROM maintenance m
    JOIN assets a ON a.id = m.assetId
    ORDER BY m.createdAt DESC
  `).all();
  res.json(list);
});

router.post('/', (req, res) => {
  const { assetId, details, cost, status } = req.body;
  if (!assetId) return res.status(400).json({ error: 'assetId is required' });
  const asset = db.prepare('SELECT id FROM assets WHERE id = ?').get(assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const result = db.prepare(
    'INSERT INTO maintenance (assetId, details, cost, status) VALUES (?, ?, ?, ?)'
  ).run(asset.id, details || null, cost != null ? cost : null, status || 'in_progress');
  db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('under_repair', asset.id);
  logActivity(req.user.id, 'maintenance_create', 'maintenance', result.lastInsertRowid);
  const row = db.prepare('SELECT m.*, a.assetId as assetCode, a.name as assetName FROM maintenance m JOIN assets a ON a.id = m.assetId WHERE m.id = ?').get(result.lastInsertRowid);
  res.status(201).json(row);
});

router.patch('/:id', (req, res) => {
  const { details, cost, status } = req.body;
  const m = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Maintenance record not found' });
  db.prepare(
    'UPDATE maintenance SET details = COALESCE(?, details), cost = COALESCE(?, cost), status = COALESCE(?, status) WHERE id = ?'
  ).run(details ?? m.details, cost ?? m.cost, status ?? m.status, req.params.id);
  if (status === 'completed') {
    db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('available', m.assetId);
  }
  logActivity(req.user.id, 'maintenance_update', 'maintenance', parseInt(req.params.id, 10));
  const updated = db.prepare('SELECT m.*, a.assetId as assetCode, a.name as assetName FROM maintenance m JOIN assets a ON a.id = m.assetId WHERE m.id = ?').get(req.params.id);
  res.json(updated);
});

module.exports = router;
