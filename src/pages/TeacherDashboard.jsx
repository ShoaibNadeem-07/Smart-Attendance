import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import QRDisplay from '../components/QRDisplay';
import AttendanceTable from '../components/AttendanceTable';
import StatCard from '../components/StatCard';
import Toast from '../components/Toast';
import { TableSkeleton } from '../components/Skeleton';

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [session, setSession] = useState(null);
  const [qrToken, setQrToken] = useState('');
  const [countdown, setCountdown] = useState(10);
  const [attendance, setAttendance] = useState([]);
  const [socket, setSocket] = useState(null);
  const [sessionTitle, setSessionTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [pastSessions, setPastSessions] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [toast, setToast] = useState(null);

  // Refs to access latest state inside socket callbacks
  const sessionRef = useRef(null);
  const socketRef = useRef(null);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { socketRef.current = socket; }, [socket]);

  const showToast = (message, type = 'info') => setToast({ message, type, key: Date.now() });

  const fetchAttendance = async (sessionId) => {
    try {
      const { data } = await api.get(`/session/${sessionId}/attendance`);
      setAttendance(data.attendance || []);
    } catch (err) {
      showToast('Failed to load attendance data.', 'error');
    }
  };

  // Start QR refresh for a given session via WebSocket
  const startQRRefresh = useCallback((sock, sessId) => {
    if (!sock || !sessId) return;
    sock.emit('join-session', sessId);
    sock.emit('start-qr-refresh', sessId);
  }, []);

  const fetchSessions = useCallback(async () => {
    try {
      const { data } = await api.get('/session');
      setPastSessions(data.sessions || []);
      const active = (data.sessions || []).find(s => s.is_active);
      if (active) {
        setSession(active);
        fetchAttendance(active.id);
        // Auto-resume QR refresh for active session
        if (socketRef.current?.connected) {
          startQRRefresh(socketRef.current, active.id);
        }
      }
    } catch (err) {
      showToast('Failed to load sessions. Please refresh.', 'error');
    } finally {
      setPageLoading(false);
    }
  }, [startQRRefresh]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  useEffect(() => {
    const newSocket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('[WS] Connected');
      // On reconnect, re-start QR refresh if there's an active session
      const activeSession = sessionRef.current;
      if (activeSession) {
        startQRRefresh(newSocket, activeSession.id);
      }
    });

    newSocket.on('connect_error', () => showToast('Real-time connection lost. Reconnecting...', 'warning'));

    newSocket.on('qr-refresh', ({ token }) => {
      setQrToken(token);
      setCountdown(10);
    });

    newSocket.on('attendance-update', (record) => {
      setAttendance(prev => {
        if (prev.find(a => a.student_id === record.student_id)) return prev;
        return [record, ...prev];
      });
      showToast(`${record.student_name || 'A student'} marked present!`, 'success');
    });

    newSocket.on('session-ended', () => {
      setSession(null);
      setQrToken('');
      setAttendance([]);
      fetchSessions();
    });

    return () => newSocket.disconnect();
  }, [startQRRefresh]);

  useEffect(() => {
    if (!session || !qrToken) return;
    const timer = setInterval(() => setCountdown(prev => (prev > 0 ? prev - 1 : 10)), 1000);
    return () => clearInterval(timer);
  }, [session, qrToken]);

  const startSession = async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/session/start', { title: sessionTitle || 'Attendance Session' });
      setSession(data.session);
      setQrToken(data.session.qrToken);
      setCountdown(10);
      setAttendance([]);
      // Start WebSocket QR refresh
      startQRRefresh(socket, data.session.id);
      showToast('Session started! QR code is now live.', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to start session.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const endSession = async () => {
    if (!session) return;
    try {
      await api.post(`/session/${session.id}/end`);
      if (socket) socket.emit('stop-qr-refresh', session.id);
      setSession(null);
      setQrToken('');
      setAttendance([]);
      fetchSessions();
      showToast('Session ended successfully.', 'info');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to end session.', 'error');
    }
  };

  const exportCSV = async () => {
    if (!session) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/session/${session.id}/export`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_session_${session.id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV exported successfully!', 'success');
    } catch (err) {
      showToast('Failed to export CSV.', 'error');
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  // Calculate stats
  const totalSessions = pastSessions.length;
  const totalStudents = pastSessions.reduce((sum, s) => sum + (s.attendance_count || 0), 0);
  const avgAttendance = totalSessions > 0 ? Math.round(totalStudents / totalSessions) : 0;

  return (
    <div className="page-container min-h-screen">
      {toast && <Toast key={toast.key} message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <header className="border-b border-white/10 bg-surface-900/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">SmartAttend</h1>
              <p className="text-xs text-gray-400">Teacher Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-500 to-primary-500 flex items-center justify-center text-white text-xs font-bold">
                {user.name?.[0]?.toUpperCase() || 'T'}
              </div>
              <span className="text-sm text-gray-300">{user.name}</span>
            </div>
            <button onClick={logout} className="btn-ghost text-sm py-2 px-4">Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-fade-in">
          <StatCard
            label="Total Sessions"
            value={pageLoading ? '—' : totalSessions}
            subtext="All time"
            color="primary"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>}
          />
          <StatCard
            label="Total Attendance"
            value={pageLoading ? '—' : totalStudents}
            subtext="Students marked"
            color="accent"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
          />
          <StatCard
            label="Avg. / Session"
            value={pageLoading ? '—' : avgAttendance}
            subtext="Students average"
            color="purple"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
          />
          <StatCard
            label="Status"
            value={session ? 'LIVE' : 'Idle'}
            subtext={session ? `Session #${session.id}` : 'No active session'}
            color={session ? 'accent' : 'amber'}
            animate={!!session}
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>}
          />
        </div>

        {!session ? (
          <div className="animate-fade-in">
            <div className="glass-card p-8 max-w-lg mx-auto">
              <div className="text-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-600/20 to-accent-400/10 border border-accent-500/20 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-white">Start New Session</h2>
                <p className="text-gray-400 mt-1 text-sm">Generate a dynamic QR code for your students</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Session Title</label>
                  <input
                    id="session-title"
                    type="text"
                    className="input-field"
                    placeholder="e.g., Data Structures — Lecture 5"
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                  />
                </div>
                <button
                  id="start-session-btn"
                  onClick={startSession}
                  className="btn-accent w-full flex items-center justify-center gap-2"
                  disabled={loading}
                >
                  {loading ? (
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  {loading ? 'Starting...' : 'Start Session'}
                </button>
              </div>
            </div>

            {/* Past Sessions */}
            {pastSessions.length > 0 && (
              <div className="mt-8">
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center gap-2 text-gray-400 hover:text-gray-300 transition-colors mx-auto"
                >
                  <svg className={`w-4 h-4 transition-transform duration-300 ${showHistory ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                  {showHistory ? 'Hide' : 'Show'} Past Sessions ({pastSessions.filter(s => !s.is_active).length})
                </button>

                {showHistory && (
                  <div className="mt-4 grid gap-3 max-w-2xl mx-auto animate-slide-up">
                    {pastSessions.filter(s => !s.is_active).map((s) => (
                      <div key={s.id} className="glass-card p-4 flex items-center justify-between group hover:border-white/20 transition-all">
                        <div>
                          <p className="font-medium text-gray-200">{s.title}</p>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-xs text-gray-500 flex items-center gap-1">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                              {new Date(s.start_time).toLocaleDateString()}
                            </span>
                            <span className="text-xs text-gray-500 flex items-center gap-1">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                              {s.attendance_count} students
                            </span>
                          </div>
                        </div>
                        <span className="badge-info">Ended</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="animate-fade-in">
            {/* Session info bar */}
            <div className="glass-card p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="badge-success">
                  <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse mr-1" />
                  LIVE
                </span>
                <div>
                  <h3 className="font-semibold text-white">{session.title || 'Attendance Session'}</h3>
                  <p className="text-xs text-gray-400">Session #{session.id} • {attendance.length} present</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={exportCSV} className="btn-ghost text-sm py-2 px-4 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export CSV
                </button>
                <button id="end-session-btn" onClick={endSession} className="btn-danger text-sm py-2 px-4 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                  </svg>
                  End Session
                </button>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* QR Code */}
              <div className="glass-card p-6">
                <h3 className="text-lg font-semibold text-white mb-4 text-center flex items-center justify-center gap-2">
                  <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                  </svg>
                  Scan This QR Code
                </h3>
                <QRDisplay token={qrToken} countdown={countdown} />
              </div>

              {/* Attendance List */}
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <svg className="w-5 h-5 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    Live Attendance
                  </h3>
                  <div className="flex items-center gap-2 bg-accent-500/10 rounded-full px-3 py-1.5 border border-accent-500/20">
                    <span className="text-xl font-bold text-accent-400">{attendance.length}</span>
                    <span className="text-xs text-accent-400/70">present</span>
                  </div>
                </div>
                {pageLoading ? <TableSkeleton rows={3} /> : <AttendanceTable records={attendance} />}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
