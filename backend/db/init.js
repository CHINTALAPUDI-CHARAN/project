require('dotenv').config();
const db = require('./connection');

function init() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'it_staff', 'employee')),
      department TEXT,
      phone TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assetId TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'assigned', 'under_repair', 'retired')),
      warrantyInfo TEXT,
      purchaseDate TEXT,
      category TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assetId INTEGER NOT NULL REFERENCES assets(id),
      userId INTEGER NOT NULL REFERENCES users(id),
      assignedAt TEXT DEFAULT (datetime('now')),
      returnedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_allocations_user ON allocations(userId);
    CREATE INDEX IF NOT EXISTS idx_allocations_asset ON allocations(assetId);

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assetId INTEGER NOT NULL REFERENCES assets(id),
      userId INTEGER NOT NULL REFERENCES users(id),
      issueType TEXT NOT NULL CHECK(issueType IN ('repair', 'damage', 'software', 'other')),
      description TEXT,
      imageUrl TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'resolved')),
      itComments TEXT,
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets(userId);
    CREATE INDEX IF NOT EXISTS idx_tickets_asset ON tickets(assetId);

    CREATE TABLE IF NOT EXISTS maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assetId INTEGER NOT NULL REFERENCES assets(id),
      details TEXT,
      cost REAL,
      status TEXT DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed')),
      createdAt TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_maintenance_asset ON maintenance(assetId);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER REFERENCES users(id),
      action TEXT NOT NULL,
      entityType TEXT,
      entityId INTEGER,
      createdAt TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(createdAt);
  `);

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (userCount.c === 0) {
    const bcrypt = require('bcryptjs');
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(
      'INSERT INTO users (email, passwordHash, name, role, department) VALUES (?, ?, ?, ?, ?)'
    ).run('admin@trackcore.com', hash, 'Admin', 'admin', 'Admin');
    console.log('Default admin created: admin@trackcore.com / admin123');
  }

  console.log('Database initialized successfully.');
  return db;
}

module.exports = { init };
