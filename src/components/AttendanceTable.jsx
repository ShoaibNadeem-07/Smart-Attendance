export default function AttendanceTable({ records }) {
  if (!records || records.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="w-16 h-16 mx-auto text-gray-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <p className="text-gray-500">No attendance records yet</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-white/10">
            <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">#</th>
            <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Student</th>
            <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider hidden sm:table-cell">Email</th>
            <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Time</th>
            <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record, index) => (
            <tr
              key={record.id || index}
              className="border-b border-white/5 hover:bg-white/5 transition-colors animate-slide-in"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <td className="py-3 px-4 text-sm text-gray-400">{index + 1}</td>
              <td className="py-3 px-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white text-xs font-bold">
                    {(record.student_name || 'S')[0].toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-gray-200">{record.student_name || 'Student'}</span>
                </div>
              </td>
              <td className="py-3 px-4 text-sm text-gray-400 hidden sm:table-cell">{record.student_email || record.email || '-'}</td>
              <td className="py-3 px-4 text-sm text-gray-400">
                {record.timestamp ? new Date(record.timestamp).toLocaleTimeString() : '-'}
              </td>
              <td className="py-3 px-4">
                <span className="badge-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-400 mr-1.5" />
                  Present
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
