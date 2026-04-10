import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchAttendance, createManualRecord } from '../../store/slices/attendanceSlice';
import toast from 'react-hot-toast';
import { Plus, Search, Filter, Check, X, Clock } from 'lucide-react';

export function AttendancePage() {
  const dispatch = useAppDispatch();
  const { records, total, loading } = useAppSelector((state) => state.attendance);
  const { user } = useAppSelector((state) => state.auth);

  const [filters, setFilters] = useState({ page: 1, startDate: new Date().toISOString().split('T')[0] });
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualForm, setManualForm] = useState({ userId: '', sessionId: '', status: 'Present', reason: '' });

  useEffect(() => {
    dispatch(fetchAttendance(filters));
  }, [dispatch, filters]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await dispatch(createManualRecord(manualForm));
    if (createManualRecord.fulfilled.match(result)) {
      toast.success('Record created');
      setShowManualForm(false);
      setManualForm({ userId: '', sessionId: '', status: 'Present', reason: '' });
    } else {
      toast.error('Failed to create record');
    }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'Present': return <Check className="w-4 h-4 text-green-600" />;
      case 'Absent': return <X className="w-4 h-4 text-red-600" />;
      case 'Late': return <Clock className="w-4 h-4 text-yellow-600" />;
      default: return null;
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'Present': return 'bg-green-50 text-green-700';
      case 'Absent': return 'bg-red-50 text-red-700';
      case 'Late': return 'bg-yellow-50 text-yellow-700';
      default: return 'bg-gray-50 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Attendance</h1>
        {(user?.role === 'Teacher' || user?.role === 'School_Admin') && (
          <button onClick={() => setShowManualForm(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
            <Plus className="w-4 h-4" /> Manual Entry
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm border flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-sm font-medium text-gray-600 mb-1">Date</label>
          <input type="date" value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value, page: 1 })}
            className="px-3 py-2 border rounded-lg" />
        </div>
        <button onClick={() => dispatch(fetchAttendance(filters))} className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200">
          <Search className="w-4 h-4" /> Search
        </button>
      </div>

      {/* Records table */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Time</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Method</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.map((record: any) => (
                <tr key={record.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{record.full_name || record.user_id}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${statusColor(record.status)}`}>
                      {statusIcon(record.status)} {record.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(record.timestamp).toLocaleTimeString()}</td>
                  <td className="px-4 py-3 text-gray-500">{record.method}</td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">No records found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t">
          <p className="text-sm text-gray-500">Total: {total}</p>
          <div className="flex gap-2">
            <button disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              className="px-3 py-1 border rounded disabled:opacity-50">Prev</button>
            <button onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              className="px-3 py-1 border rounded">Next</button>
          </div>
        </div>
      </div>

      {/* Manual entry modal */}
      {showManualForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Manual Attendance Entry</h3>
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Student/Staff ID</label>
                <input value={manualForm.userId} onChange={(e) => setManualForm({ ...manualForm, userId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Session ID</label>
                <input value={manualForm.sessionId} onChange={(e) => setManualForm({ ...manualForm, sessionId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select value={manualForm.status} onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg">
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Reason</label>
                <textarea value={manualForm.reason} onChange={(e) => setManualForm({ ...manualForm, reason: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg" rows={3} required />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowManualForm(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
