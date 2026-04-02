import { QRCodeSVG } from 'qrcode.react';

export default function QRDisplay({ token, countdown }) {
  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <div className="w-64 h-64 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
          <p className="text-gray-500 text-sm">Start a session to generate QR</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="qr-glow rounded-2xl p-1 bg-gradient-to-br from-primary-500/20 to-accent-500/20">
        <div className="bg-white rounded-xl p-4">
          <QRCodeSVG
            value={token}
            size={280}
            level="H"
            includeMargin={false}
            bgColor="#ffffff"
            fgColor="#1e1b4b"
          />
        </div>
      </div>

      {/* Countdown timer */}
      <div className="flex items-center gap-3">
        <div className="relative w-12 h-12">
          <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="3"
            />
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="url(#countdownGradient)"
              strokeWidth="3"
              strokeDasharray={`${(countdown / 10) * 94.2} 94.2`}
              strokeLinecap="round"
              className="transition-all duration-1000"
            />
            <defs>
              <linearGradient id="countdownGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">
            {countdown}s
          </span>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-300">QR refreshes in</p>
          <p className="text-xs text-gray-500">Auto-rotating for security</p>
        </div>
      </div>
    </div>
  );
}
