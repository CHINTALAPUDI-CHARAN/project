const express = require('express');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../middleware/activityLog');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  if (req.user.role === 'employee') {
    const allocations = db.prepare(`
      SELECT a.id, a.assetId, a.userId, a.assignedAt, a.returnedAt,
             ast.id as assetDbId, ast.assetId as assetCode, ast.name as assetName, ast.status as assetStatus, ast.warrantyInfo
      FROM allocations a
      JOIN assets ast ON ast.id = a.assetId
      WHERE a.userId = ? AND a.returnedAt IS NULL
      ORDER BY a.assignedAt DESC
    `).all(req.user.id);
    return res.json(allocations);
  }
  const allocations = db.prepare(`
    SELECT a.id, a.assetId, a.userId, a.assignedAt, a.returnedAt,
           ast.assetId as assetCode, ast.name as assetName, u.name as userName, u.email
    FROM allocations a
    JOIN assets ast ON ast.id = a.assetId
    JOIN users u ON u.id = a.userId
    ORDER BY a.assignedAt DESC
  `).all();
  res.json(allocations);
});

router.post('/', requireRole('it_staff', 'admin'), (req, res) => {
  const { assetId, userId } = req.body;
  if (!assetId || !userId) return res.status(400).json({ error: 'assetId and userId are required' });
  const asset = db.prepare('SELECT id, status FROM assets WHERE id = ?').get(assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const current = db.prepare('SELECT id FROM allocations WHERE assetId = ? AND returnedAt IS NULL').get(asset.id);
  if (current) return res.status(400).json({ error: 'Asset is already assigned' });
  const result = db.prepare('INSERT INTO allocations (assetId, userId) VALUES (?, ?)').run(asset.id, userId);
  db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('assigned', asset.id);
  logActivity(req.user.id, 'allocation_create', 'allocations', result.lastInsertRowid);
  const allocation = db.prepare(`
    SELECT a.id, a.assetId, a.userId, a.assignedAt, a.returnedAt,
           ast.assetId as assetCode, ast.name as assetName, u.name as userName
    FROM allocations a
    JOIN assets ast ON ast.id = a.assetId
    JOIN users u ON u.id = a.userId
    WHERE a.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(allocation);
});

router.post('/:id/return', requireRole('it_staff', 'admin'), (req, res) => {
  const alloc = db.prepare('SELECT id, assetId FROM allocations WHERE id = ? AND returnedAt IS NULL').get(req.params.id);
  if (!alloc) return res.status(404).json({ error: 'Allocation not found or already returned' });
  db.prepare('UPDATE allocations SET returnedAt = datetime("now") WHERE id = ?').run(req.params.id);
  db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('available', alloc.assetId);
  logActivity(req.user.id, 'allocation_return', 'allocations', parseInt(req.params.id, 10));
  res.json({ ok: true });
});

module.exports = router;
