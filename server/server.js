require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { getDb } = require('./db');

const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/session');
const attendanceRoutes = require('./routes/attendance');
const { setupSocket } = require('./utils/socket');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST']
  }
});

app.set('io', io);

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/session', sessionRoutes);
app.use('/api/attendance', attendanceRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'SmartAttend API is running' });
});

setupSocket(io);

// Output frontend in production
const path = require('path');
if (process.env.NODE_ENV === 'production') {
  const frontendDistPath = path.join(__dirname, '../dist');
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;

// Initialize database then start server
getDb().then(() => {
  server.listen(PORT, () => {
    console.log(`\n🚀 SmartAttend Server running on http://localhost:${PORT}`);
    console.log(`📍 College Location: ${process.env.COLLEGE_LAT}, ${process.env.COLLEGE_LNG}`);
    console.log(`📏 Allowed Radius: ${process.env.ALLOWED_RADIUS_METERS || 100}m\n`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
