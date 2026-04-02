const { queryOne, runSql } = require('../db');
const { generateQRToken } = require('../utils/qr');

// Track active QR refresh intervals per session
const activeIntervals = new Map();

function setupSocket(io) {
  io.on('connection', (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    socket.on('join-session', (sessionId) => {
      socket.join(`session_${sessionId}`);
      console.log(`[Socket] ${socket.id} joined session_${sessionId}`);
    });

    socket.on('start-qr-refresh', (sessionId) => {
      console.log(`[Socket] Starting QR refresh for session ${sessionId}`);

      // Join the session room first
      socket.join(`session_${sessionId}`);

      // Clear existing interval for this session if any
      if (activeIntervals.has(sessionId)) {
        clearInterval(activeIntervals.get(sessionId));
      }

      // Generate and send initial QR token to all room members
      const initial = generateQRToken(sessionId);
      runSql('UPDATE sessions SET current_token = ? WHERE id = ?', [initial.token, sessionId]);
      io.to(`session_${sessionId}`).emit('qr-refresh', { token: initial.token, timestamp: initial.timestamp });

      // Refresh every 10 seconds
      const interval = setInterval(() => {
        const session = queryOne('SELECT is_active FROM sessions WHERE id = ?', [sessionId]);
        if (!session || !session.is_active) {
          clearInterval(interval);
          activeIntervals.delete(sessionId);
          io.to(`session_${sessionId}`).emit('session-ended');
          return;
        }

        const { token, timestamp } = generateQRToken(sessionId);
        runSql('UPDATE sessions SET current_token = ? WHERE id = ?', [token, sessionId]);
        io.to(`session_${sessionId}`).emit('qr-refresh', { token, timestamp });
        console.log(`[Socket] QR refreshed for session ${sessionId}`);
      }, 10000);

      activeIntervals.set(sessionId, interval);
    });

    socket.on('stop-qr-refresh', (sessionId) => {
      if (activeIntervals.has(sessionId)) {
        clearInterval(activeIntervals.get(sessionId));
        activeIntervals.delete(sessionId);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });
}

module.exports = { setupSocket, activeIntervals };
