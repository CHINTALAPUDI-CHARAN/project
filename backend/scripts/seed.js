/**
 * Seed script: adds sample users, assets, allocations, and tickets for testing.
 * Run from backend folder: node scripts/seed.js
 * (Database must already be initialized: npm run init-db)
 */
require('dotenv').config();
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'trackcore.db');
const db = new Database(dbPath);

function seed() {
  const hash = (pwd) => bcrypt.hashSync(pwd, 10);

  // Ensure admin exists
  let admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@trackcore.com');
  if (!admin) {
    db.prepare(
      'INSERT INTO users (email, passwordHash, name, role, department) VALUES (?, ?, ?, ?, ?)'
    ).run('admin@trackcore.com', hash('admin123'), 'Admin', 'admin', 'Admin');
    admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@trackcore.com');
    console.log('Created admin: admin@trackcore.com / admin123');
  }

  // Sample IT Staff and Employees
  const users = [
    { email: 'it@trackcore.com', password: 'it123', name: 'IT User', role: 'it_staff', department: 'IT' },
    { email: 'charan@trackcore.com', password: 'emp123', name: 'Charan', role: 'employee', department: 'Engineering' },
    { email: 'employee2@trackcore.com', password: 'emp123', name: 'Jane Doe', role: 'employee', department: 'Marketing' },
  ];
  for (const u of users) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email);
    if (!existing) {
      db.prepare(
        'INSERT INTO users (email, passwordHash, name, role, department) VALUES (?, ?, ?, ?, ?)'
      ).run(u.email, hash(u.password), u.name, u.role, u.department);
      console.log('Created user:', u.email, '/', u.password);
    }
  }

  // Sample assets
  const assets = [
    { assetId: 'LAP-001', name: 'Dell Latitude 5520', status: 'available', warrantyInfo: '2 years', category: 'Laptop' },
    { assetId: 'LAP-002', name: 'HP EliteBook 840', status: 'available', warrantyInfo: '3 years', category: 'Laptop' },
    { assetId: 'MON-001', name: 'Dell 24" Monitor', status: 'available', warrantyInfo: '1 year', category: 'Monitor' },
    { assetId: 'PHN-001', name: 'iPhone 14', status: 'assigned', warrantyInfo: '1 year', category: 'Phone' },
    { assetId: 'HD-001', name: 'External SSD 1TB', status: 'available', warrantyInfo: '2 years', category: 'Storage' },
  ];
  for (const a of assets) {
    const existing = db.prepare('SELECT id FROM assets WHERE assetId = ?').get(a.assetId);
    if (!existing) {
      db.prepare(
        'INSERT INTO assets (assetId, name, status, warrantyInfo, category) VALUES (?, ?, ?, ?, ?)'
      ).run(a.assetId, a.name, a.status, a.warrantyInfo || null, a.category || null);
      console.log('Created asset:', a.assetId, '-', a.name);
    }
  }

  // Allocations: assign some assets to employees
  const charan = db.prepare('SELECT id FROM users WHERE email = ?').get('charan@trackcore.com');
  const jane = db.prepare('SELECT id FROM users WHERE email = ?').get('employee2@trackcore.com');
  const lap1 = db.prepare('SELECT id FROM assets WHERE assetId = ?').get('LAP-001');
  const lap2 = db.prepare('SELECT id FROM assets WHERE assetId = ?').get('LAP-002');
  const phn1 = db.prepare('SELECT id FROM assets WHERE assetId = ?').get('PHN-001');

  if (charan && lap1) {
    const alloc = db.prepare('SELECT id FROM allocations WHERE assetId = ? AND returnedAt IS NULL').get(lap1.id);
    if (!alloc) {
      db.prepare('INSERT INTO allocations (assetId, userId) VALUES (?, ?)').run(lap1.id, charan.id);
      db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('assigned', lap1.id);
      console.log('Assigned LAP-001 to Charan');
    }
  }
  if (charan && phn1) {
    const alloc = db.prepare('SELECT id FROM allocations WHERE assetId = ? AND returnedAt IS NULL').get(phn1.id);
    if (!alloc) {
      db.prepare('INSERT INTO allocations (assetId, userId) VALUES (?, ?)').run(phn1.id, charan.id);
      db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('assigned', phn1.id);
      console.log('Assigned PHN-001 to Charan');
    }
  }
  if (jane && lap2) {
    const alloc = db.prepare('SELECT id FROM allocations WHERE assetId = ? AND returnedAt IS NULL').get(lap2.id);
    if (!alloc) {
      db.prepare('INSERT INTO allocations (assetId, userId) VALUES (?, ?)').run(lap2.id, jane.id);
      db.prepare('UPDATE assets SET status = ? WHERE id = ?').run('assigned', lap2.id);
      console.log('Assigned LAP-002 to Jane Doe');
    }
  }

  // One sample ticket (Charan reported issue on LAP-001)
  const ticketExists = db.prepare('SELECT id FROM tickets LIMIT 1').get();
  if (!ticketExists && charan && lap1) {
    db.prepare(
      'INSERT INTO tickets (assetId, userId, issueType, description, status) VALUES (?, ?, ?, ?, ?)'
    ).run(lap1.id, charan.id, 'software', 'OS update failed, need reimage', 'open');
    console.log('Created sample ticket for LAP-001');
  }

  console.log('Seed completed.');
}

seed();
db.close();
