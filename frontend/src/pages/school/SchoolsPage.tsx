import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchSchools } from '../../store/slices/schoolSlice';
import { schoolApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, School, MapPin, Mail, Phone } from 'lucide-react';

export function SchoolsPage() {
  const dispatch = useAppDispatch();
  const { schools, loading } = useAppSelector((state) => state.school);
  const { user } = useAppSelector((state) => state.auth);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', contactEmail: '', contactPhone: '' });

  useEffect(() => { dispatch(fetchSchools(user?.tenant_id)); }, [dispatch, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await schoolApi.createSchool({ ...form, tenantId: user?.tenant_id });
      toast.success('School created');
      setShowCreate(false);
      dispatch(fetchSchools(user?.tenant_id));
    } catch { toast.error('Failed to create school'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Schools</h1>
        {(user?.role === 'Municipality_Admin' || user?.role === 'Platform_Admin') && (
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
            <Plus className="w-4 h-4" /> Add School
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {schools.map((school: any) => (
          <div key={school.id} className="bg-white rounded-xl p-5 shadow-sm border hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-primary-50 rounded-lg"><School className="w-5 h-5 text-primary-600" /></div>
              <div>
                <h3 className="font-semibold">{school.name}</h3>
                {school.address && <p className="text-sm text-gray-500 flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" />{school.address}</p>}
                {school.contact_email && <p className="text-sm text-gray-500 flex items-center gap-1"><Mail className="w-3 h-3" />{school.contact_email}</p>}
                {school.contact_phone && <p className="text-sm text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3" />{school.contact_phone}</p>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Create School</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input placeholder="School Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <input placeholder="Contact Email" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <input placeholder="Contact Phone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
