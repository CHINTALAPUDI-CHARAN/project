const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');
const { logActivity } = require('../middleware/activityLog');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(auth);

function ticketWithDetails(t) {
  const asset = db.prepare('SELECT assetId, name FROM assets WHERE id = ?').get(t.assetId);
  const user = db.prepare('SELECT name, email FROM users WHERE id = ?').get(t.userId);
  return {
    ...t,
    assetCode: asset?.assetId,
    assetName: asset?.name,
    userName: user?.name,
    userEmail: user?.email,
  };
}

router.get('/', (req, res) => {
  if (req.user.role === 'employee') {
    const tickets = db.prepare('SELECT * FROM tickets WHERE userId = ? ORDER BY createdAt DESC').all(req.user.id);
    return res.json(tickets.map(ticketWithDetails));
  }
  const tickets = db.prepare('SELECT * FROM tickets ORDER BY createdAt DESC').all();
  res.json(tickets.map(ticketWithDetails));
});

router.get('/:id', (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (req.user.role === 'employee' && ticket.userId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  res.json(ticketWithDetails(ticket));
});

router.post('/', (req, res, next) => {
  const handler = (req, res) => {
    const { assetId, issueType, description } = req.body;
    if (!assetId || !issueType) return res.status(400).json({ error: 'assetId and issueType are required' });
    const asset = db.prepare('SELECT id FROM assets WHERE id = ?').get(assetId);
    if (!asset) return res.status(404).json({ error: 'Asset not found' });
    const allocation = db.prepare('SELECT id FROM allocations WHERE assetId = ? AND userId = ? AND returnedAt IS NULL').get(asset.id, req.user.id);
    if (!allocation) return res.status(403).json({ error: 'Asset not assigned to you' });
    const it = issueType.toLowerCase();
    if (!['repair', 'damage', 'software', 'other'].includes(it)) return res.status(400).json({ error: 'Invalid issueType' });
    let imageUrl = null;
    if (req.file && req.file.path) {
      imageUrl = '/api/uploads/' + path.basename(req.file.path);
    }
    const result = db.prepare(
      'INSERT INTO tickets (assetId, userId, issueType, description, imageUrl, status) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(asset.id, req.user.id, it, description || null, imageUrl, 'open');
    logActivity(req.user.id, 'ticket_create', 'tickets', result.lastInsertRowid);
    const created = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(ticketWithDetails(created));
  };
  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: 'File upload error' });
    handler(req, res);
  });
});

router.patch('/:id', requireRole('it_staff', 'admin'), (req, res) => {
  const { status, itComments } = req.body;
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  const newStatus = status || ticket.status;
  const newComments = itComments !== undefined ? (ticket.itComments ? ticket.itComments + '\n' + itComments : itComments) : ticket.itComments;
  db.prepare('UPDATE tickets SET status = ?, itComments = ?, updatedAt = datetime("now") WHERE id = ?').run(newStatus, newComments, req.params.id);
  logActivity(req.user.id, 'ticket_update', 'tickets', parseInt(req.params.id, 10));
  const updated = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);
  res.json(ticketWithDetails(updated));
});

module.exports = router;
