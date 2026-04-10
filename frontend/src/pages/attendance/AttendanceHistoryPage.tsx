import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchAttendance } from '../../store/slices/attendanceSlice';
import { Calendar, Download } from 'lucide-react';

export function AttendanceHistoryPage() {
  const dispatch = useAppDispatch();
  const { records, total, loading } = useAppSelector((state) => state.attendance);
  const [filters, setFilters] = useState({
    page: 1,
    startDate: '',
    endDate: '',
    status: '',
  });

  useEffect(() => {
    dispatch(fetchAttendance(filters));
  }, [dispatch, filters]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Attendance History</h1>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-sm border flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">From</label>
          <input type="date" value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value, page: 1 })}
            className="px-3 py-2 border rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">To</label>
          <input type="date" value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value, page: 1 })}
            className="px-3 py-2 border rounded-lg" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">Status</label>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
            className="px-3 py-2 border rounded-lg">
            <option value="">All</option>
            <option value="Present">Present</option>
            <option value="Late">Late</option>
            <option value="Absent">Absent</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Time</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Method</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {records.map((r: any) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">{new Date(r.timestamp).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    r.status === 'Present' ? 'bg-green-50 text-green-700' :
                    r.status === 'Late' ? 'bg-yellow-50 text-yellow-700' : 'bg-red-50 text-red-700'
                  }`}>{r.status}</span>
                </td>
                <td className="px-4 py-3 text-gray-500">{new Date(r.timestamp).toLocaleTimeString()}</td>
                <td className="px-4 py-3 text-gray-500">{r.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
