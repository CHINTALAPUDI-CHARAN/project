const db = require('../db/connection');

function logActivity(userId, action, entityType = null, entityId = null) {
  try {
    db.prepare(
      'INSERT INTO activity_logs (userId, action, entityType, entityId) VALUES (?, ?, ?, ?)'
    ).run(userId, action, entityType, entityId);
  } catch (e) {
    console.error('Activity log error:', e);
  }
}

module.exports = { logActivity };
