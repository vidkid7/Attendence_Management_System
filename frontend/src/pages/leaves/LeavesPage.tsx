import { useEffect, useState } from 'react';
import { leavesApi } from '../../services/api';
import { useAppSelector } from '../../store/hooks';
import toast from 'react-hot-toast';
import { Plus, Check, X as XIcon } from 'lucide-react';

export function LeavesPage() {
  const { user } = useAppSelector((state) => state.auth);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '', leaveType: 'Sick' });

  const fetchLeaves = async () => {
    try {
      const res = await leavesApi.list({});
      setLeaves(res.data.data);
    } catch {}
  };

  useEffect(() => { fetchLeaves(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await leavesApi.create(form);
      toast.success('Leave request submitted');
      setShowCreate(false);
      fetchLeaves();
    } catch (err: any) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleApprove = async (id: string) => {
    try { await leavesApi.approve(id); toast.success('Approved'); fetchLeaves(); } catch { toast.error('Failed'); }
  };

  const handleReject = async (id: string) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    try { await leavesApi.reject(id, reason); toast.success('Rejected'); fetchLeaves(); } catch { toast.error('Failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Leave Requests</h1>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
          <Plus className="w-4 h-4" /> New Request
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Type</th>
              <th className="text-left px-4 py-3 font-medium">Period</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-left px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {leaves.map((l: any) => (
              <tr key={l.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">{l.full_name}</td>
                <td className="px-4 py-3">{l.leave_type}</td>
                <td className="px-4 py-3 text-gray-500">{l.start_date} - {l.end_date}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs ${l.status === 'Approved' ? 'bg-green-50 text-green-700' : l.status === 'Rejected' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'}`}>{l.status}</span>
                </td>
                <td className="px-4 py-3">
                  {l.status === 'Pending' && (user?.role === 'Teacher' || user?.role === 'School_Admin') && (
                    <div className="flex gap-2">
                      <button onClick={() => handleApprove(l.id)} className="text-green-600"><Check className="w-4 h-4" /></button>
                      <button onClick={() => handleReject(l.id)} className="text-red-600"><XIcon className="w-4 h-4" /></button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">New Leave Request</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                <option value="Sick">Sick Leave</option>
                <option value="Personal">Personal Leave</option>
                <option value="Emergency">Emergency Leave</option>
              </select>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <textarea placeholder="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 border rounded-lg" rows={3} required />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
