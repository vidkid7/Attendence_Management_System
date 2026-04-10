import { useEffect, useState, useCallback } from 'react';
import { useAppSelector } from '../../store/hooks';
import { schoolApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, Users, Search, GraduationCap, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';

export function StudentsPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { user } = useAppSelector((state) => state.auth);
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');

  const schoolId = user?.school_id || '';

  const fetchStudents = useCallback(async () => {
    if (!schoolId) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await schoolApi.getStudents(schoolId, {
        search: search || undefined,
        classId: selectedClass || undefined,
        sectionId: selectedSection || undefined,
      });
      setStudents(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [schoolId, search, selectedClass, selectedSection]);

  const fetchClasses = useCallback(async () => {
    if (!schoolId) return;
    try {
      const res = await schoolApi.getClasses(schoolId);
      setClasses(res.data);
    } catch {}
  }, [schoolId]);

  const fetchSections = useCallback(async () => {
    if (!selectedClass) { setSections([]); return; }
    try {
      const res = await schoolApi.getSections(selectedClass);
      setSections(res.data);
    } catch {}
  }, [selectedClass]);

  useEffect(() => { fetchClasses(); }, [fetchClasses]);
  useEffect(() => { fetchSections(); }, [fetchSections]);
  useEffect(() => {
    const timer = setTimeout(fetchStudents, 300);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const formatDate = (d: string) => d ? new Date(d).toLocaleDateString() : '—';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-blue-400" />
            {t('students.title')}
          </h1>
          {students.length > 0 && (
            <p className="text-sm opacity-60 mt-0.5">{students.length} {t('common.total').toLowerCase()}</p>
          )}
        </div>
        <button
          onClick={() => toast('Student enrollment via Import/Export or school admin portal', { icon: 'ℹ️' })}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
          style={{background:'linear-gradient(135deg,#1B4FD8,#2563EB)'}}>
          <Plus className="w-4 h-4" /> {t('students.add_student')}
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
              placeholder={t('students.search')}
              className="glass-input w-full pl-9 pr-4 py-2 rounded-lg text-sm"
            />
          </div>
          <select
            value={selectedClass}
            onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection(''); }}
            className="glass-input px-3 py-2 rounded-lg text-sm"
          >
            <option value="">{t('students.all_classes')}</option>
            {classes.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="glass-input px-3 py-2 rounded-lg text-sm"
            disabled={!selectedClass}
          >
            <option value="">{t('students.all_sections')}</option>
            {sections.map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-8">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton h-10 mb-3 rounded-lg" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="opacity-60">{t('students.no_students')}</p>
            <p className="text-sm opacity-40 mt-1">{t('students.import_hint')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.07)'}}>
                  {[t('students.roll_number'), t('students.student_name'), t('students.class'), t('students.section'), t('students.enrolled_date')].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold opacity-50 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s: any) => (
                  <tr key={s.id} className="transition-colors"
                    style={{borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.06)'}}
                    onMouseEnter={e => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)')}
                    onMouseLeave={e => (e.currentTarget.style.background='transparent')}>
                    <td className="px-4 py-3 text-sm font-mono opacity-70">{s.roll_number || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
                          style={{background:'linear-gradient(135deg,#1B4FD8,#7c3aed)'}}>
                          {s.full_name?.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium">{s.full_name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm opacity-70">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> {s.class_name || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm opacity-70">{s.section_name || '—'}</td>
                    <td className="px-4 py-3 text-sm opacity-60">{formatDate(s.enrollment_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

