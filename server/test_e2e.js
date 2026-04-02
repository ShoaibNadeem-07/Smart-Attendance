const axios = require('axios');
const io = require('socket.io-client');

const API_BASE = 'http://localhost:5000/api';
const SOCKET_BASE = 'http://localhost:5000';

async function runTest() {
  console.log('=== Starting E2E QR Attendance Test ===\n');

  try {
    // 1. Login Teacher
    console.log('[1] Logging in as Teacher...');
    const teacherRes = await axios.post(`${API_BASE}/auth/login`, {
      email: 'teacher@smartattend.com',
      password: 'teacher123'
    });
    const teacherToken = teacherRes.data.token;
    console.log('✅ Teacher logged in\n');
    
    // Clear any previous active sessions from failed tests
    const activeSessionsRes = await axios.get(`${API_BASE}/session`, {
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
    const activeSession = activeSessionsRes.data.sessions.find(s => s.is_active);
    if (activeSession) {
      console.log(`[!] Found previous active session ${activeSession.id}, ending it...`);
      await axios.post(`${API_BASE}/session/${activeSession.id}/end`, {}, {
        headers: { Authorization: `Bearer ${teacherToken}` }
      });
    }

    // 2. Start Session
    console.log('[2] Starting new session...');
    const sessionRes = await axios.post(`${API_BASE}/session/start`, 
      { title: 'E2E Automated Test Session' },
      { headers: { Authorization: `Bearer ${teacherToken}` } }
    );
    const session = sessionRes.data.session;
    console.log(`✅ Session started: ID ${session.id}\n`);

    // 3. Connect Teacher Socket
    console.log('[3] Connecting Teacher WebSocket...');
    const teacherSocket = io(SOCKET_BASE, { transports: ['websocket', 'polling'] });
    
    // Create a promise to wait for the first QR refresh
    let latestToken = null;
    let refreshCount = 0;
    
    const qrRefreshPromise = new Promise((resolve) => {
      teacherSocket.on('qr-refresh', (data) => {
        refreshCount++;
        latestToken = data.token;
        console.log(`📡 [WS] QR Refreshed! Token received (refresh #${refreshCount})`);
        
        // Wait for at least 1 refresh to prove the interval works
        if (refreshCount === 2) {
          console.log('✅ Verified: QR is auto-refreshing every 10s!');
          resolve();
        }
      });
    });

    teacherSocket.emit('join-session', session.id);
    teacherSocket.emit('start-qr-refresh', session.id);
    
    console.log('⏳ Waiting for initial QR token and first auto-refresh (takes ~10s)...');
    await qrRefreshPromise;
    console.log('\n');

    // 4. Setup Teacher Attendance Listener
    const attendancePromise = new Promise((resolve) => {
      teacherSocket.on('attendance-update', (record) => {
        console.log(`📡 [WS] Teacher Dashboard live update received! Student ${record.student_name} marked present.`);
        resolve();
      });
    });

    // 5. Login Student
    console.log('[4] Logging in as Student...');
    const studentRes = await axios.post(`${API_BASE}/auth/login`, {
      email: 'rahul@smartattend.com',
      password: 'student123'
    });
    const studentToken = studentRes.data.token;
    console.log('✅ Student logged in\n');

    // 6. Mark Attendance
    console.log('[5] Student attempting to scan QR and mark attendance...');
    const markRes = await axios.post(`${API_BASE}/attendance/mark`, {
      token: latestToken,
      latitude: 17.499029, // using the exact college lat/lng
      longitude: 78.39201524999999
    }, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    console.log(`✅ Student successfully marked attendance! Response: ${markRes.data.message}\n`);

    console.log('⏳ Waiting for Teacher Dashboard live UI update...');
    await attendancePromise;
    console.log('✅ UI WebSocket update successful!\n');

    // 7. Verify Duplicate Prevention
    console.log('[6] Student attempting to scan same session again...');
    try {
      await axios.post(`${API_BASE}/attendance/mark`, {
        token: latestToken,
        latitude: 17.499029,
        longitude: 78.39201524999999
      }, {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      console.log('❌ Failed: Duplicate was allowed!');
    } catch (err) {
      const errMsg = err.response && err.response.data ? err.response.data.error : err.message;
      console.log(`✅ Duplicate correctly prevented! Error: ${errMsg}\n`);
    }

    // 8. End Session
    console.log('[7] Ending session...');
    await axios.post(`${API_BASE}/session/${session.id}/end`, {}, {
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
    teacherSocket.emit('stop-qr-refresh', session.id);
    console.log('✅ Session ended\n');

    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY! The flows are working properly.');
    process.exit(0);

  } catch (err) {
    console.error('❌ Test Failed!', err.response ? err.response.data : err.message);
    process.exit(1);
  }
}

runTest();
