import { useEffect, useState } from 'react';
import { holidaysApi } from '../../services/api';
import { useAppSelector } from '../../store/hooks';
import toast from 'react-hot-toast';
import { Plus, Trash2, CalendarDays } from 'lucide-react';

export function HolidaysPage() {
  const { user } = useAppSelector((state) => state.auth);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', date: '', isRecurring: false });

  const fetchHolidays = async () => {
    try { const res = await holidaysApi.list({}); setHolidays(res.data); } catch {}
  };

  useEffect(() => { fetchHolidays(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await holidaysApi.create({ ...form, schoolId: user?.school_id });
      toast.success('Holiday added'); setShowCreate(false); fetchHolidays();
    } catch { toast.error('Failed'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this holiday?')) return;
    try { await holidaysApi.delete(id); toast.success('Deleted'); fetchHolidays(); } catch { toast.error('Failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Holidays</h1>
        {(user?.role === 'School_Admin' || user?.role === 'Municipality_Admin') && (
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
            <Plus className="w-4 h-4" /> Add Holiday
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {holidays.map((h: any) => (
          <div key={h.id} className="bg-white rounded-xl p-4 shadow-sm border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CalendarDays className="w-5 h-5 text-primary-500" />
              <div>
                <p className="font-medium">{h.name}</p>
                <p className="text-sm text-gray-500">{new Date(h.date).toLocaleDateString()}</p>
                {h.is_recurring && <span className="text-xs text-primary-600">Recurring</span>}
              </div>
            </div>
            {(user?.role === 'School_Admin' || user?.role === 'Municipality_Admin') && (
              <button onClick={() => handleDelete(h.id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
            )}
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-semibold mb-4">Add Holiday</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input placeholder="Holiday Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })} />
                Recurring every year
              </label>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
