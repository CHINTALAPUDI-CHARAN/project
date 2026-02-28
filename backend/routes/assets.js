const express = require('express');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../middleware/activityLog');

const router = express.Router();

router.use(auth);

router.get('/', requireRole('it_staff', 'admin'), (req, res) => {
  const { search, status } = req.query;
  let sql = 'SELECT * FROM assets WHERE 1=1';
  const params = [];
  if (search) {
    sql += ' AND (assetId LIKE ? OR name LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  sql += ' ORDER BY id DESC';
  const assets = db.prepare(sql).all(...params);
  res.json(assets);
});

router.get('/:id', (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  res.json(asset);
});

router.post('/', requireRole('it_staff', 'admin'), (req, res) => {
  const { assetId, name, status, warrantyInfo, purchaseDate, category } = req.body;
  if (!assetId || !name) return res.status(400).json({ error: 'assetId and name are required' });
  const st = status || 'available';
  try {
    const result = db.prepare(
      'INSERT INTO assets (assetId, name, status, warrantyInfo, purchaseDate, category) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(assetId, name, st, warrantyInfo || null, purchaseDate || null, category || null);
    logActivity(req.user.id, 'asset_create', 'assets', result.lastInsertRowid);
    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(asset);
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(400).json({ error: 'Asset ID already exists' });
    throw e;
  }
});

router.patch('/:id', requireRole('it_staff', 'admin'), (req, res) => {
  const { assetId, name, status, warrantyInfo, purchaseDate, category } = req.body;
  const asset = db.prepare('SELECT id FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  db.prepare(
    'UPDATE assets SET assetId = COALESCE(?, assetId), name = COALESCE(?, name), status = COALESCE(?, status), warrantyInfo = COALESCE(?, warrantyInfo), purchaseDate = COALESCE(?, purchaseDate), category = COALESCE(?, category) WHERE id = ?'
  ).run(assetId ?? row.assetId, name ?? row.name, status ?? row.status, warrantyInfo ?? row.warrantyInfo, purchaseDate ?? row.purchaseDate, category ?? row.category, req.params.id);
  logActivity(req.user.id, 'asset_update', 'assets', parseInt(req.params.id, 10));
  const updated = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', requireRole('it_staff', 'admin'), (req, res) => {
  const asset = db.prepare('SELECT id FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  db.prepare('DELETE FROM assets WHERE id = ?').run(req.params.id);
  logActivity(req.user.id, 'asset_delete', 'assets', parseInt(req.params.id, 10));
  res.status(204).send();
});

module.exports = router;
