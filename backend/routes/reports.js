const express = require('express');
const db = require('../db/connection');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/summary', (req, res) => {
  const totalAssets = db.prepare('SELECT COUNT(*) as c FROM assets').get();
  const byStatus = db.prepare('SELECT status, COUNT(*) as count FROM assets GROUP BY status').all();
  const byDepartment = db.prepare(`
    SELECT u.department, COUNT(DISTINCT a.assetId) as count
    FROM allocations al
    JOIN users u ON u.id = al.userId
    JOIN assets a ON a.id = al.assetId
    WHERE al.returnedAt IS NULL
    GROUP BY u.department
  `).all();
  const maintenanceCost = db.prepare('SELECT COALESCE(SUM(cost), 0) as total FROM maintenance').get();
  const openTickets = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status != 'resolved'").get();
  res.json({
    totalAssets: totalAssets.c,
    byStatus,
    byDepartment,
    totalMaintenanceCost: maintenanceCost.total,
    openTickets: openTickets.c,
  });
});

router.get('/pdf', requireRole('admin', 'it_staff'), (req, res) => {
  const summary = db.prepare('SELECT COUNT(*) as c FROM assets').get();
  const byDept = db.prepare(`
    SELECT u.department, COUNT(DISTINCT al.assetId) as count
    FROM allocations al
    JOIN users u ON u.id = al.userId
    WHERE al.returnedAt IS NULL
    GROUP BY u.department
  `).all();
  const cost = db.prepare('SELECT COALESCE(SUM(cost), 0) as total FROM maintenance').get();
  const text = [
    'Track Core Report',
    'Generated: ' + new Date().toISOString(),
    'Total Assets: ' + summary.c,
    'By Department: ' + JSON.stringify(byDept),
    'Total Maintenance Cost: ' + cost.total,
  ].join('\n');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename=trackcore-report.pdf');
  res.send(Buffer.from(text, 'utf-8'));
});

module.exports = router;
