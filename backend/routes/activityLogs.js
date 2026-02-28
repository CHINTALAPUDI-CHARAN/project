const express = require('express');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(auth);
router.use(requireRole('admin'));

router.get('/', (req, res) => {
  const { limit = 100 } = req.query;
  const logs = db.prepare(`
    SELECT l.id, l.userId, l.action, l.entityType, l.entityId, l.createdAt, u.name as userName, u.email
    FROM activity_logs l
    LEFT JOIN users u ON u.id = l.userId
    ORDER BY l.createdAt DESC
    LIMIT ?
  `).all(Math.min(parseInt(limit, 10) || 100, 500));
  res.json(logs);
});

module.exports = router;
