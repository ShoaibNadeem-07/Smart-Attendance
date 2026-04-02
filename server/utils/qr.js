const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const QR_SECRET = process.env.QR_SECRET || 'qr_fallback_secret';
const QR_EXPIRY_SECONDS = 15; // slightly more than refresh interval for clock tolerance

/**
 * Generate a signed QR token for a session
 */
function generateQRToken(sessionId) {
  const nonce = uuidv4();
  const timestamp = Date.now();

  const token = jwt.sign(
    {
      session_id: sessionId,
      timestamp,
      nonce,
      type: 'qr_attendance'
    },
    QR_SECRET,
    { expiresIn: `${QR_EXPIRY_SECONDS}s` }
  );

  return { token, timestamp, nonce };
}

/**
 * Verify a QR token and return its payload
 */
function verifyQRToken(token) {
  try {
    const decoded = jwt.verify(token, QR_SECRET);
    if (decoded.type !== 'qr_attendance') {
      return { valid: false, error: 'Invalid token type' };
    }

    // Additional time check: token must be less than 15 seconds old
    const age = (Date.now() - decoded.timestamp) / 1000;
    if (age > QR_EXPIRY_SECONDS) {
      return { valid: false, error: 'QR code expired. Please scan the latest code.' };
    }

    return { valid: true, payload: decoded };
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return { valid: false, error: 'QR code expired. Please scan the latest code.' };
    }
    return { valid: false, error: 'Invalid QR code.' };
  }
}

module.exports = { generateQRToken, verifyQRToken, QR_EXPIRY_SECONDS };
