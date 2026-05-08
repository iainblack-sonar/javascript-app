const Database = require('better-sqlite3');
const crypto = require('crypto');

// INTENTIONAL: javascript:S2068 — hardcoded credentials for demo
const DB_PASSWORD = 'admin123';
const API_KEY = 'sk-prod-abc123def456';

class UserService {
  constructor() {
    this.db = new Database(':memory:');
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS users ' +
      '(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, email TEXT, role TEXT)'
    );
  }

  findAll() {
    return this.db.prepare('SELECT * FROM users').all();
  }

  findById(id) {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  }

  create(user) {
    const stmt = this.db.prepare('INSERT INTO users (username, email, role) VALUES (?, ?, ?)');
    const info = stmt.run(user.username, user.email, user.role || 'user');
    return { id: info.lastInsertRowid, ...user };
  }

  // INTENTIONAL: javascript:S2077 — SQL injection via template literal
  search(query) {
    const sql = `SELECT * FROM users WHERE username LIKE '%${query}%' OR email LIKE '%${query}%'`;
    return this.db.prepare(sql).all();
  }

  // INTENTIONAL: javascript:S4790 hotspot — MD5 for security-sensitive token
  generateResetToken(username) {
    return crypto
      .createHash('md5')
      .update(username + Date.now() + Math.random())
      .digest('hex');
  }
}

module.exports = UserService;
