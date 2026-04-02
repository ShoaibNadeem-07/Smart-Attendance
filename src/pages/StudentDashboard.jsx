import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import QRScanner from '../components/QRScanner';
import StatCard from '../components/StatCard';
import Toast from '../components/Toast';

export default function StudentDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [status, setStatus] = useState(null);
  const [message, setMessage] = useState('');
  const [location, setLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState('');
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'info') => setToast({ message: msg, type, key: Date.now() });

  // Get current location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLocationLoading(false);
        },
        (err) => {
          setLocationError('Location access denied. Please enable GPS to mark attendance.');
          setLocationLoading(false);
          showToast('Location access denied. Enable GPS in your browser settings.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setLocationError('Geolocation is not supported by your browser.');
      setLocationLoading(false);
    }
  }, []);

  // Fetch attendance history
  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await api.get('/attendance/my');
      setHistory(data.attendance || []);
    } catch (err) {
      showToast('Failed to load attendance history.', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => { fetchHistory(); }, []);

  // Refetch history after successful scan
  useEffect(() => {
    if (status === 'success') fetchHistory();
  }, [status]);

  const handleScan = async (token) => {
    if (!location) {
      setStatus('error');
      setMessage('Location not available. Please enable GPS and refresh.');
      showToast('GPS location required to mark attendance.', 'error');
      return;
    }

    setStatus('submitting');
    setShowScanner(false);

    try {
      const { data } = await api.post('/attendance/mark', {
        token,
        latitude: location.lat,
        longitude: location.lng,
      });
      setStatus('success');
      setMessage(data.message || 'Attendance marked successfully!');
      showToast('Attendance marked successfully! 🎉', 'success');
    } catch (err) {
      setStatus('error');
      const errMsg = err.response?.data?.error || 'Failed to mark attendance.';
      setMessage(errMsg);
      showToast(errMsg, 'error');
    }
  };

  const resetScanner = () => { setStatus(null); setMessage(''); setShowScanner(false); };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  // Stats
  const totalPresent = history.length;
  const todayCount = history.filter(r => {
    const d = new Date(r.timestamp);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  }).length;
  const lastAttendance = history.length > 0 ? new Date(history[0].timestamp).toLocaleDateString() : 'Never';

  return (
    <div className="page-container min-h-screen">
      {toast && <Toast key={toast.key} message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <header className="border-b border-white/10 bg-surface-900/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">SmartAttend</h1>
              <p className="text-xs text-gray-400">Student Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white text-xs font-bold">
                {user.name?.[0]?.toUpperCase() || 'S'}
              </div>
              <span className="text-sm text-gray-300">{user.name}</span>
            </div>
            <button onClick={logout} className="btn-ghost text-sm py-2 px-4">Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-fade-in">
          <StatCard
            label="Total Present"
            value={historyLoading ? '—' : totalPresent}
            subtext="All sessions"
            color="accent"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          />
          <StatCard
            label="Today"
            value={historyLoading ? '—' : todayCount}
            subtext={todayCount > 0 ? 'Marked present' : 'Not yet marked'}
            color="primary"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
          />
          <StatCard
            label="Last Marked"
            value={historyLoading ? '—' : (totalPresent > 0 ? lastAttendance : '—')}
            subtext="Most recent"
            color="purple"
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          />
          <StatCard
            label="GPS Status"
            value={locationLoading ? '...' : location ? '✓ OK' : '✗ Off'}
            subtext={locationLoading ? 'Acquiring...' : location ? 'Location acquired' : 'Not available'}
            color={location ? 'accent' : 'red'}
            icon={<svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
          />
        </div>

        {/* Location warning */}
        {locationError && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm flex items-start gap-3 animate-slide-up">
            <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <p className="font-medium">Location Required</p>
              <p className="text-amber-400/70 text-xs mt-1">{locationError}</p>
            </div>
          </div>
        )}

        {/* Scan Area */}
        <div className="glass-card p-6 sm:p-8 mb-8 animate-slide-up">
          {status === null && (
            <div className="text-center">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-600/20 to-primary-400/10 border border-primary-500/20 flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Mark Your Attendance</h2>
              <p className="text-gray-400 mb-6 text-sm">Scan the QR code displayed by your teacher</p>

              {!showScanner ? (
                <button
                  id="open-scanner-btn"
                  onClick={() => setShowScanner(true)}
                  className="btn-primary inline-flex items-center gap-2 text-lg px-8 py-4"
                  disabled={!location}
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {locationLoading ? 'Acquiring GPS...' : 'Scan QR Code'}
                </button>
              ) : (
                <QRScanner onScan={handleScan} />
              )}

              {!location && !locationLoading && (
                <p className="text-red-400/70 text-xs mt-3">⚠ Enable location services to scan</p>
              )}
            </div>
          )}

          {status === 'submitting' && (
            <div className="text-center py-12 animate-fade-in">
              <div className="relative w-20 h-20 mx-auto mb-6">
                <div className="absolute inset-0 rounded-full border-4 border-primary-500/20" />
                <div className="absolute inset-0 rounded-full border-4 border-primary-400 border-t-transparent animate-spin" />
                <div className="absolute inset-2 rounded-full border-4 border-accent-400/30 border-b-transparent animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
              </div>
              <p className="text-gray-200 text-lg font-medium">Verifying attendance...</p>
              <div className="flex flex-col gap-1 mt-3">
                <p className="text-gray-500 text-xs flex items-center justify-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" /> Checking QR token signature
                </p>
                <p className="text-gray-500 text-xs flex items-center justify-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" style={{ animationDelay: '200ms' }} /> Validating GPS location
                </p>
                <p className="text-gray-500 text-xs flex items-center justify-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" style={{ animationDelay: '400ms' }} /> Checking session & duplicates
                </p>
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="text-center py-12 animate-bounce-in">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-accent-500/20 to-accent-400/10 border border-accent-500/30 flex items-center justify-center mx-auto mb-5">
                <svg className="w-12 h-12 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-accent-400 mb-2">Attendance Marked!</h3>
              <p className="text-gray-400 mb-8 text-sm">{message}</p>
              <button onClick={resetScanner} className="btn-ghost">
                <svg className="w-4 h-4 mr-2 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Dashboard
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="text-center py-12 animate-bounce-in">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-red-500/20 to-red-400/10 border border-red-500/30 flex items-center justify-center mx-auto mb-5">
                <svg className="w-12 h-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-red-400 mb-2">Verification Failed</h3>
              <p className="text-gray-400 mb-8 text-sm max-w-md mx-auto">{message}</p>
              <button onClick={resetScanner} className="btn-primary">
                <svg className="w-4 h-4 mr-2 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Try Again
              </button>
            </div>
          )}
        </div>

        {/* Attendance History */}
        <div className="glass-card p-6 animate-slide-up" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Attendance History
            </h3>
            <button onClick={fetchHistory} className="text-gray-400 hover:text-gray-300 transition-colors p-1" title="Refresh">
              <svg className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>

          {historyLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-4 p-3 animate-pulse">
                  <div className="w-10 h-10 rounded-xl bg-white/5" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-40 bg-white/5 rounded" />
                    <div className="h-3 w-56 bg-white/5 rounded" />
                  </div>
                  <div className="h-6 w-16 bg-white/5 rounded-full" />
                </div>
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <p className="text-gray-500 font-medium">No attendance records yet</p>
              <p className="text-gray-600 text-xs mt-1">Scan a QR code to mark your first attendance</p>
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((record, i) => (
                <div
                  key={record.id || i}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/10 hover:bg-white/[0.05] transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-400/10 border border-primary-500/20 flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-primary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-gray-200 text-sm">{record.session_title || 'Session'}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {record.teacher_name && <span>By {record.teacher_name} • </span>}
                        {new Date(record.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className="badge-success">Present</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
