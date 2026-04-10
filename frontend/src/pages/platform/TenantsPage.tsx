import { useState, useEffect } from 'react';
import { platformApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, Building2 } from 'lucide-react';

export function TenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', adminEmail: '', adminName: '' });

  const fetchTenants = async () => {
    try {
      const res = await platformApi.getTenants();
      setTenants(res.data || []);
    } catch (err) {
      console.error('Failed to fetch tenants:', err);
      setTenants([]);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createTenant(form);
      toast.success('Tenant provisioned');
      setShowCreate(false);
      fetchTenants();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tenants</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg"
        >
          <Plus className="w-4 h-4" /> Provision Tenant
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tenants.map((t: any) => (
          <div key={t.id} className="bg-white rounded-xl p-5 shadow-sm border">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-primary-50 rounded-lg">
                <Building2 className="w-5 h-5 text-primary-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{t.name}</h3>
                <p className="text-sm text-gray-500">Slug: {t.slug}</p>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${t.is_active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                >
                  {t.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Provision Tenant</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                placeholder="Tenant Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
              <input
                placeholder="URL Slug"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
              <input
                placeholder="Admin Name"
                value={form.adminName}
                onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
              <input
                placeholder="Admin Email"
                type="email"
                value={form.adminEmail}
                onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2 border rounded-lg"
                >
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
