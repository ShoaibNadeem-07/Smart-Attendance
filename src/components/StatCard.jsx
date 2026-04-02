export default function StatCard({ icon, label, value, subtext, color = 'primary', animate = false }) {
  const colors = {
    primary: {
      bg: 'from-primary-600/20 to-primary-500/10',
      border: 'border-primary-500/20',
      icon: 'from-primary-500 to-primary-400',
      value: 'text-primary-300',
    },
    accent: {
      bg: 'from-accent-600/20 to-accent-500/10',
      border: 'border-accent-500/20',
      icon: 'from-accent-500 to-accent-400',
      value: 'text-accent-300',
    },
    amber: {
      bg: 'from-amber-600/20 to-amber-500/10',
      border: 'border-amber-500/20',
      icon: 'from-amber-500 to-amber-400',
      value: 'text-amber-300',
    },
    red: {
      bg: 'from-red-600/20 to-red-500/10',
      border: 'border-red-500/20',
      icon: 'from-red-500 to-red-400',
      value: 'text-red-300',
    },
    purple: {
      bg: 'from-purple-600/20 to-purple-500/10',
      border: 'border-purple-500/20',
      icon: 'from-purple-500 to-purple-400',
      value: 'text-purple-300',
    },
  };

  const c = colors[color] || colors.primary;

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${c.bg} border ${c.border} p-5 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg group`}>
      {/* Subtle glow effect */}
      <div className="absolute -top-8 -right-8 w-24 h-24 rounded-full bg-gradient-to-br opacity-20 blur-2xl group-hover:opacity-30 transition-opacity" 
           style={{ backgroundImage: `linear-gradient(to bottom right, var(--tw-gradient-stops))` }} />
      
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1">{label}</p>
          <p className={`text-3xl font-bold ${c.value} ${animate ? 'animate-bounce-in' : ''}`}>{value}</p>
          {subtext && <p className="text-xs text-gray-500 mt-1">{subtext}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${c.icon} flex items-center justify-center shadow-lg shrink-0`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
