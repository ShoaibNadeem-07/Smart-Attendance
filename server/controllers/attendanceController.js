const { queryOne, runSql } = require('../db');
const { verifyQRToken } = require('../utils/qr');
const { isWithinRadius } = require('../utils/geo');
const { queryAll } = require('../db');
require('dotenv').config();

function markAttendance(req, res) {
  try {
    const { token, latitude, longitude } = req.body;
    const studentId = req.user.id;

    if (!token) {
      return res.status(400).json({ error: 'QR token is required.' });
    }

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Location (latitude, longitude) is required.' });
    }

    // 1. Verify QR token signature + expiry
    const verification = verifyQRToken(token);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.error });
    }

    const { session_id } = verification.payload;

    // 2. Check session is active
    const session = queryOne('SELECT * FROM sessions WHERE id = ? AND is_active = 1', [session_id]);
    if (!session) {
      return res.status(400).json({ error: 'Session is not active or does not exist.' });
    }

    // 3. Verify the token matches the current session token (prevent replay of old tokens)
    if (session.current_token !== token) {
      return res.status(400).json({ error: 'QR code expired. Please scan the latest code.' });
    }

    // 4. Check geolocation
    const geoCheck = isWithinRadius(parseFloat(latitude), parseFloat(longitude));
    if (!geoCheck.withinRadius) {
      return res.status(400).json({
        error: `You are outside the allowed area. Distance: ${geoCheck.distance}m (max: ${process.env.ALLOWED_RADIUS_METERS || 100}m)`
      });
    }

    // 5. Check duplicate attendance
    const existing = queryOne(
      'SELECT id FROM attendance WHERE session_id = ? AND student_id = ?',
      [session_id, studentId]
    );

    if (existing) {
      return res.status(400).json({ error: 'Attendance already marked for this session.' });
    }

    // 6. Mark attendance
    const result = runSql(
      'INSERT INTO attendance (session_id, student_id, latitude, longitude) VALUES (?, ?, ?, ?)',
      [session_id, studentId, latitude, longitude]
    );

    const record = {
      id: result.lastInsertRowid,
      session_id,
      student_id: studentId,
      student_name: req.user.name,
      latitude,
      longitude,
      timestamp: new Date().toISOString(),
      status: 'present'
    };

    // Emit real-time update via socket
    if (req.app.get('io')) {
      req.app.get('io').to(`session_${session_id}`).emit('attendance-update', record);
    }

    res.status(201).json({
      message: 'Attendance marked successfully!',
      attendance: record
    });
  } catch (err) {
    console.error('Mark attendance error:', err);
    res.status(500).json({ error: 'Failed to mark attendance.' });
  }
}

function getStudentAttendance(req, res) {
  try {
    const studentId = req.user.id;
    const records = queryAll(`
      SELECT a.*, s.title as session_title, u.name as teacher_name
      FROM attendance a
      JOIN sessions s ON a.session_id = s.id
      JOIN users u ON s.teacher_id = u.id
      WHERE a.student_id = ?
      ORDER BY a.timestamp DESC
    `, [studentId]);

    res.json({ attendance: records });
  } catch (err) {
    console.error('Get student attendance error:', err);
    res.status(500).json({ error: 'Failed to fetch attendance.' });
  }
}

module.exports = { markAttendance, getStudentAttendance };
