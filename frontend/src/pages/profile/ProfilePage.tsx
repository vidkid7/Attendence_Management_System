import { useAppSelector } from '../../store/hooks';
import { useState } from 'react';
import { usersApi } from '../../services/api';
import toast from 'react-hot-toast';
import { User, Mail, Phone, Shield, Calendar } from 'lucide-react';

export function ProfilePage() {
  const { user } = useAppSelector((state) => state.auth);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user?.full_name || '', phone: user?.phone || '' });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await usersApi.updateProfile(form);
      toast.success('Profile updated');
      setEditing(false);
    } catch { toast.error('Failed to update'); }
  };

  if (!user) return null;

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold">Profile</h1>

      <div className="bg-white rounded-xl p-6 shadow-sm border">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center">
            <User className="w-8 h-8 text-primary-600" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">{user.full_name}</h2>
            <p className="text-gray-500">{user.role?.replace('_', ' ')}</p>
          </div>
        </div>

        {!editing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">{user.email}</span>
            </div>
            {user.phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="w-4 h-4 text-gray-400" />
                <span className="text-gray-600">{user.phone}</span>
              </div>
            )}
            <div className="flex items-center gap-3 text-sm">
              <Shield className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">{user.role?.replace('_', ' ')}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="w-4 h-4 text-gray-400" />
              <span className="text-gray-600">Joined {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}</span>
            </div>
            <button onClick={() => setEditing(true)} className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm">Edit Profile</button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="text-sm font-medium">Full Name</label>
              <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg mt-1" />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary-600 text-white rounded-lg">Save</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
