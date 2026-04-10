import { useEffect, useState, useCallback } from 'react';
import { useAppSelector } from '../../store/hooks';
import { schoolApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, Users, Search, Briefcase, Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';

const ROLE_COLORS: Record<string, string> = {
  Teacher: 'rgba(27,79,216,0.20)',
  School_Admin: 'rgba(139,92,246,0.20)',
  Vice_Principal: 'rgba(212,175,55,0.20)',
  Principal: 'rgba(220,38,38,0.20)',
};

export function StaffPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { user } = useAppSelector((state) => state.auth);
  const [staff, setStaff] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('');

  const schoolId = user?.school_id || '';

  const fetchStaff = useCallback(async () => {
    if (!schoolId) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await schoolApi.getStaff(schoolId, {
        search: search || undefined,
        departmentId: selectedDept || undefined,
      });
      setStaff(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  }, [schoolId, search, selectedDept]);

  const fetchDepartments = useCallback(async () => {
    if (!schoolId) return;
    try {
      const res = await schoolApi.getDepartments(schoolId);
      setDepartments(res.data);
    } catch {}
  }, [schoolId]);

  useEffect(() => { fetchDepartments(); }, [fetchDepartments]);
  useEffect(() => {
    const timer = setTimeout(fetchStaff, 300);
    return () => clearTimeout(timer);
  }, [fetchStaff]);

  const getRoleLabel = (role: string) => role?.replace(/_/g, ' ') || 'Staff';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-purple-400" />
            {t('staff.title')}
          </h1>
          {staff.length > 0 && (
            <p className="text-sm opacity-60 mt-0.5">{staff.length} {t('common.total').toLowerCase()}</p>
          )}
        </div>
        <button
          onClick={() => toast('Add staff via User Management → Create User', { icon: 'ℹ️' })}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
          style={{background:'linear-gradient(135deg,#7c3aed,#6d28d9)'}}>
          <Plus className="w-4 h-4" /> {t('staff.add_staff')}
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('staff.search')}
              className="glass-input w-full pl-9 pr-4 py-2 rounded-lg text-sm"
            />
          </div>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="glass-input px-3 py-2 rounded-lg text-sm"
          >
            <option value="">{t('staff.all_departments')}</option>
            {departments.map((d: any) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Staff Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      ) : staff.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p className="opacity-60">{t('staff.no_staff')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map((s: any) => (
            <div key={s.id} className="glass-card p-5 hover:scale-[1.01] transition-transform">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                  style={{background: ROLE_COLORS[s.role] || 'rgba(27,79,216,0.20)',
                    border: isDark ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(0,0,0,0.12)'}}>
                  {s.full_name?.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm truncate">{s.full_name}</h3>
                  <span className="text-xs px-2 py-0.5 rounded-full mt-0.5 inline-block"
                    style={{
                      background: ROLE_COLORS[s.role] || 'rgba(27,79,216,0.15)',
                      border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(0,0,0,0.10)',
                    }}>
                    {getRoleLabel(s.role)}
                  </span>
                  {s.department_name && (
                    <p className="text-xs opacity-50 mt-1">{s.department_name}</p>
                  )}
                </div>
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${s.is_active ? 'bg-green-400' : 'bg-red-400'}`} />
              </div>
              <div className="mt-3 space-y-1.5">
                {s.email && (
                  <div className="flex items-center gap-2 text-xs opacity-60">
                    <Mail className="w-3 h-3" />
                    <span className="truncate">{s.email}</span>
                  </div>
                )}
                {s.phone && (
                  <div className="flex items-center gap-2 text-xs opacity-60">
                    <Phone className="w-3 h-3" />
                    <span>{s.phone}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

