const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const {
  startSession, endSession, getAttendance, getTeacherSessions, exportCSV
} = require('../controllers/sessionController');

router.post('/start', authMiddleware, requireRole('teacher'), startSession);
router.post('/:sessionId/end', authMiddleware, requireRole('teacher'), endSession);
router.get('/:sessionId/attendance', authMiddleware, getAttendance);
router.get('/:sessionId/export', authMiddleware, requireRole('teacher'), exportCSV);
router.get('/', authMiddleware, requireRole('teacher'), getTeacherSessions);

module.exports = router;
