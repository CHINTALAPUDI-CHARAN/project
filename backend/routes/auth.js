const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/connection');
const { auth, signToken } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res, next) => {
  const { email, password, role } = req.body;
  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Email, password and role are required' });
  }
  const normalizedRole = role === 'Admin' ? 'admin' : role === 'IT Staff' ? 'it_staff' : 'employee';
  const user = db.prepare('SELECT id, email, passwordHash, name, role, department, phone FROM users WHERE email = ?').get(email);
  if (!user || user.role !== normalizedRole) {
    return res.status(401).json({ error: 'Invalid email or role' });
  }
  if (!bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  const token = signToken(user);
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
      phone: user.phone,
    },
  });
});

router.get('/me', auth, (req, res) => {
  res.json(req.user);
});

module.exports = router;
