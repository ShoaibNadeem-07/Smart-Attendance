# SmartAttend — QR-Based Attendance System

A secure, real-time QR-based attendance system with anti-cheating mechanisms. Teachers generate dynamic QR codes that refresh every 10 seconds, and students scan them to mark attendance.

## 🔧 Tech Stack

- **Frontend**: React 19 + Vite + Tailwind CSS + Socket.io Client
- **Backend**: Node.js + Express + Socket.io + JWT
- **Database**: SQLite (via sql.js — zero config)

## 🚀 Quick Start

### 1. Install Dependencies

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies (from project root)
cd ..
npm install
```

### 2. Seed Sample Data (Optional)

```bash
cd server
node seed.js
```

This creates sample accounts:
| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Teacher | teacher@smartattend.com   | teacher123  |
| Student | rahul@smartattend.com     | student123  |
| Student | priya@smartattend.com     | student123  |
| Student | amit@smartattend.com      | student123  |

### 3. Start the Application

```bash
# Terminal 1 — Start backend server
cd server
node server.js

# Terminal 2 — Start frontend dev server (from project root)
npm run dev
```

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000

## 🔐 Anti-Cheating Mechanisms

1. **Token Expiry**: QR tokens expire after 15 seconds (refreshed every 10s)
2. **Signature Verification**: QR tokens are signed with JWT
3. **Current Token Check**: Only the latest QR token is accepted (prevents screenshot reuse)
4. **Geolocation Validation**: Haversine formula checks student is within 100m of campus
5. **Duplicate Prevention**: One attendance per student per session (DB unique constraint)

## 📍 Location Configuration

Edit `server/.env` to update the college location:

```
COLLEGE_LAT=17.499029
COLLEGE_LNG=78.39201524999999
ALLOWED_RADIUS_METERS=100
```

## 📡 API Endpoints

| Method | Endpoint                      | Auth     | Description          |
|--------|-------------------------------|----------|----------------------|
| POST   | /api/auth/register            | None     | Register new user    |
| POST   | /api/auth/login               | None     | Login                |
| POST   | /api/session/start            | Teacher  | Start session        |
| POST   | /api/session/:id/end          | Teacher  | End session          |
| GET    | /api/session/:id/attendance   | Any      | Get attendance list  |
| GET    | /api/session/:id/export       | Teacher  | Export CSV           |
| POST   | /api/attendance/mark          | Student  | Mark attendance      |
| GET    | /api/attendance/my            | Student  | Get own history      |

## 📁 Project Structure

```text
├── server/                  # Backend
│   ├── controllers/         # Route handlers
│   ├── middleware/           # JWT auth
│   ├── routes/              # API routes
│   ├── utils/               # Geo, QR, Socket helpers
│   ├── server.js            # Entry point
│   ├── db.js                # SQLite setup
│   └── seed.js              # Sample data
├── src/                     # Frontend
│   ├── pages/               # Login, Register, Dashboards
│   ├── components/          # QRDisplay, QRScanner, AttendanceTable
│   └── services/            # Axios API client
└── README.md
```

## 🌍 Deployment Guide (Render)

SmartAttend is configured to be deployed as a unified Full-Stack Web Service on platforms like Render or Railway. The backend will automatically serve the built frontend interface in production.

1. **Change Frontend Base URL**
   In `src/services/api.js`, make sure the base URL is pointing correctly:
   ```javascript
   const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
   ```
2. **Update your Render settings:**
   - **Build Command**: `npm install && npm run build && cd server && npm install`
   - **Start Command**: `node server/server.js`
   - **Environment Variables**:
     - `NODE_ENV`: `production`
     - `PORT`: `5000`
     - `JWT_SECRET`: `(your random secret)`
     - `COLLEGE_LAT`: `17.499029`
     - `COLLEGE_LNG`: `78.39201524999999`
     - `ALLOWED_RADIUS_METERS`: `100`

> **Note on SQLite Data Persistence**: Services like Render Free Tier use an **ephemeral disk**. This means that whenever your server goes to sleep or gets redeployed, the SQLite `smartattend.db` database will be completely reset. If you want ongoing data to persist indefinitely without paying for a disk, you should migrate the backend database from `sql.js` to PostgreSQL (Render offers a free PostgreSQL tier).
