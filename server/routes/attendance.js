const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middleware/auth');
const { markAttendance, getStudentAttendance } = require('../controllers/attendanceController');

router.post('/mark', authMiddleware, requireRole('student'), markAttendance);
router.get('/my', authMiddleware, requireRole('student'), getStudentAttendance);

module.exports = router;
