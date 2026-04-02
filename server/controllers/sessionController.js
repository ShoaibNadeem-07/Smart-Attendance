const { queryAll, queryOne, runSql } = require('../db');
const { generateQRToken } = require('../utils/qr');
const { createObjectCsvStringifier } = require('csv-writer');

function startSession(req, res) {
  try {
    const { title } = req.body;
    const teacherId = req.user.id;

    const active = queryOne(
      'SELECT id FROM sessions WHERE teacher_id = ? AND is_active = 1', [teacherId]
    );

    if (active) {
      return res.status(400).json({ error: 'You already have an active session. End it first.' });
    }

    const result = runSql(
      'INSERT INTO sessions (teacher_id, title) VALUES (?, ?)',
      [teacherId, title || 'Attendance Session']
    );

    const sessionId = result.lastInsertRowid;

    const { token } = generateQRToken(sessionId);
    runSql('UPDATE sessions SET current_token = ? WHERE id = ?', [token, sessionId]);

    res.status(201).json({
      message: 'Session started.',
      session: {
        id: sessionId,
        title: title || 'Attendance Session',
        qrToken: token
      }
    });
  } catch (err) {
    console.error('Start session error:', err);
    res.status(500).json({ error: 'Failed to start session.' });
  }
}

function endSession(req, res) {
  try {
    const { sessionId } = req.params;
    const teacherId = req.user.id;

    const session = queryOne(
      'SELECT * FROM sessions WHERE id = ? AND teacher_id = ?', [sessionId, teacherId]
    );

    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    if (!session.is_active) {
      return res.status(400).json({ error: 'Session already ended.' });
    }

    runSql(
      'UPDATE sessions SET is_active = 0, end_time = CURRENT_TIMESTAMP WHERE id = ?',
      [sessionId]
    );

    res.json({ message: 'Session ended successfully.' });
  } catch (err) {
    console.error('End session error:', err);
    res.status(500).json({ error: 'Failed to end session.' });
  }
}

function getAttendance(req, res) {
  try {
    const { sessionId } = req.params;

    const session = queryOne('SELECT * FROM sessions WHERE id = ?', [sessionId]);
    if (!session) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const records = queryAll(`
      SELECT a.id, a.timestamp, a.latitude, a.longitude, a.status,
             u.name as student_name, u.email as student_email
      FROM attendance a
      JOIN users u ON a.student_id = u.id
      WHERE a.session_id = ?
      ORDER BY a.timestamp DESC
    `, [sessionId]);

    res.json({
      session: {
        id: session.id,
        title: session.title,
        start_time: session.start_time,
        end_time: session.end_time,
        is_active: !!session.is_active
      },
      attendance: records,
      count: records.length
    });
  } catch (err) {
    console.error('Get attendance error:', err);
    res.status(500).json({ error: 'Failed to fetch attendance.' });
  }
}

function getTeacherSessions(req, res) {
  try {
    const teacherId = req.user.id;
    const sessions = queryAll(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM attendance WHERE session_id = s.id) as attendance_count
      FROM sessions s 
      WHERE s.teacher_id = ?
      ORDER BY s.start_time DESC
    `, [teacherId]);

    res.json({ sessions });
  } catch (err) {
    console.error('Get sessions error:', err);
    res.status(500).json({ error: 'Failed to fetch sessions.' });
  }
}

function exportCSV(req, res) {
  try {
    const { sessionId } = req.params;

    const records = queryAll(`
      SELECT a.id, u.name as student_name, u.email as student_email,
             a.timestamp, a.latitude, a.longitude, a.status
      FROM attendance a
      JOIN users u ON a.student_id = u.id
      WHERE a.session_id = ?
      ORDER BY a.timestamp ASC
    `, [sessionId]);

    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'id', title: 'ID' },
        { id: 'student_name', title: 'Student Name' },
        { id: 'student_email', title: 'Email' },
        { id: 'timestamp', title: 'Timestamp' },
        { id: 'latitude', title: 'Latitude' },
        { id: 'longitude', title: 'Longitude' },
        { id: 'status', title: 'Status' }
      ]
    });

    const csvContent = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(records);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=attendance_session_${sessionId}.csv`);
    res.send(csvContent);
  } catch (err) {
    console.error('Export CSV error:', err);
    res.status(500).json({ error: 'Failed to export CSV.' });
  }
}

module.exports = { startSession, endSession, getAttendance, getTeacherSessions, exportCSV };
