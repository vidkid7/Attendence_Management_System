import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchUsers, createUser } from '../../store/slices/usersSlice';
import toast from 'react-hot-toast';
import { Plus, Search, UserPlus } from 'lucide-react';

export function UsersPage() {
  const dispatch = useAppDispatch();
  const { users, total, loading } = useAppSelector((state) => state.users);
  const [filters, setFilters] = useState({ page: 1, search: '', role: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ email: '', fullName: '', role: 'Teacher', password: '', phone: '' });

  useEffect(() => { dispatch(fetchUsers(filters)); }, [dispatch, filters]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await dispatch(createUser(form));
    if (createUser.fulfilled.match(result)) {
      toast.success('User created');
      setShowCreate(false);
      setForm({ email: '', fullName: '', role: 'Teacher', password: '', phone: '' });
      dispatch(fetchUsers(filters));
    } else {
      toast.error('Failed to create user');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Users</h1>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
          <UserPlus className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-sm border flex flex-wrap gap-4 items-end">
        <div className="flex-1 min-w-[200px]">
          <input type="text" placeholder="Search by name..." value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            className="w-full px-3 py-2 border rounded-lg" />
        </div>
        <select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value, page: 1 })}
          className="px-3 py-2 border rounded-lg">
          <option value="">All Roles</option>
          <option value="Platform_Admin">Platform Admin</option>
          <option value="Municipality_Admin">Municipality Admin</option>
          <option value="School_Admin">School Admin</option>
          <option value="Teacher">Teacher</option>
          <option value="Student">Student</option>
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u: any) => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{u.full_name}</td>
                <td className="px-4 py-3 text-gray-500">{u.email}</td>
                <td className="px-4 py-3"><span className="px-2 py-1 bg-primary-50 text-primary-700 rounded-full text-xs">{u.role?.replace('_', ' ')}</span></td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs ${u.is_active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {u.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Create User</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <input placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input placeholder="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required minLength={8} />
              <input placeholder="Phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                <option value="Teacher">Teacher</option>
                <option value="Student">Student</option>
                <option value="School_Admin">School Admin</option>
                <option value="Municipality_Admin">Municipality Admin</option>
              </select>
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
