const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'smartattend.db');

let db = null;

async function getDb() {
  if (db) return db;

  const SQL = await initSqlJs();

  // Load existing database or create new one
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
      device_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL,
      title TEXT DEFAULT 'Attendance Session',
      start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      end_time DATETIME,
      is_active INTEGER DEFAULT 1,
      current_token TEXT,
      FOREIGN KEY (teacher_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      latitude REAL,
      longitude REAL,
      status TEXT DEFAULT 'present',
      FOREIGN KEY (session_id) REFERENCES sessions(id),
      FOREIGN KEY (student_id) REFERENCES users(id),
      UNIQUE(session_id, student_id)
    )
  `);

  saveDb();
  return db;
}

function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

// Helper to run queries and get results in a convenient format
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function queryOne(sql, params = []) {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

function runSql(sql, params = []) {
  db.run(sql, params);
  saveDb();
  
  try {
    // Attempt standard last_insert_rowid
    let lastId = db.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0];
    
    // If it's 0 or undefined, try checking sqlite_sequence for table inserts
    if (!lastId && sql.toUpperCase().includes('INSERT INTO')) {
      const match = sql.match(/INSERT\s+INTO\s+([a-zA-Z0-9_]+)/i);
      if (match && match[1]) {
        const tableName = match[1];
        const res = db.exec(`SELECT seq FROM sqlite_sequence WHERE name='${tableName}'`);
        if (res.length > 0 && res[0].values.length > 0) {
          lastId = res[0].values[0][0];
        }
      }
    }
    return { lastInsertRowid: lastId || 0 };
  } catch (err) {
    return { lastInsertRowid: 0 };
  }
}

module.exports = { getDb, saveDb, queryAll, queryOne, runSql };
