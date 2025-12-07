// simple sqlite logger using better-sqlite3 (sync writes are fine for low volume)
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

function init(dbPath, migrationsDir) {
  if (!fs.existsSync(path.dirname(dbPath))) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  const initSql = fs.readFileSync(path.join(__dirname, '..', 'migrations', 'init.sql'), 'utf8');
  db.exec(initSql);
  const insert = db.prepare(`
    INSERT INTO logs (id, timestamp, user_prompt, action_json, executed_command, exit_code, stdout, stderr, status)
    VALUES (@id, @timestamp, @user_prompt, @action_json, @executed_command, @exit_code, @stdout, @stderr, @status)
  `);
  return {
    insert,
    queryAll: (limit=100) => db.prepare('SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?').all(limit)
  };
}

module.exports = { init };
