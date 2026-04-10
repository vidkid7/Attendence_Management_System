import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchDashboard, fetchLowAttendance } from '../../store/slices/analyticsSlice';
import { subscribeDashboard } from '../../services/socket';
import { importExportApi, holidaysApi, leavesApi } from '../../services/api';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend,
} from 'chart.js';
import {
  UserCheck, UserX, Clock, Activity, AlertTriangle,
  RefreshCw, Download, BarChart3, ClipboardList, FileText,
  CalendarOff, CalendarDays, ChevronRight, Users, Zap, CheckCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import clsx from 'clsx';
import toast from 'react-hot-toast';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

type Period     = 'today' | 'week' | 'month' | 'year';
type FeedFilter = 'all' | 'Present' | 'Late' | 'Absent';

const AVATAR_PALETTE = [
  'linear-gradient(135deg,#1B4FD8,#1440B3)',
  'linear-gradient(135deg,#16a34a,#15803d)',
  'linear-gradient(135deg,#7c3aed,#6d28d9)',
  'linear-gradient(135deg,#c2410c,#b45309)',
  'linear-gradient(135deg,#0891b2,#0e7490)',
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

function fmtTime(ts: string | Date) {
  return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { dashboard, lowAttendance, loading } = useAppSelector((s) => s.analytics);
  const { user } = useAppSelector((s) => s.auth);
  const [period, setPeriod]         = useState<Period>('today');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting]   = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [upcomingHolidays, setUpcomingHolidays] = useState<any[]>([]);
  const [pendingLeaves, setPendingLeaves]       = useState<number>(0);

  const load = async () => {
    await dispatch(fetchDashboard());
    if (user?.school_id) {
      dispatch(fetchLowAttendance({ schoolId: user.school_id }));
    }
    setLastRefresh(new Date());
  };

  useEffect(() => {
    load();
    if (user?.school_id) subscribeDashboard('school', user.school_id);
    const iv = setInterval(load, 5 * 60_000);
    return () => clearInterval(iv);
  }, [dispatch, user]);

  // Load supporting data
  useEffect(() => {
    holidaysApi.list({ upcoming: true, limit: 3 }).then((r) => {
      setUpcomingHolidays(r.data?.holidays || r.data || []);
    }).catch(() => {});
    leavesApi.list({ status: 'Pending', limit: 1 }).then((r) => {
      const items = r.data?.leaves || r.data || [];
      setPendingLeaves(Array.isArray(items) ? items.length : r.data?.total || 0);
    }).catch(() => {});
  }, []);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleExport = async () => {
    if (!user?.school_id) { toast.error('No school selected'); return; }
    setExporting(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await importExportApi.exportAttendance({
        schoolId: user.school_id,
        startDate: today,
        endDate: today,
      });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-${today}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Attendance exported successfully');
    } catch {
      toast.error('Export failed. Please try again.');
    }
    setExporting(false);
  };

  // ── Data ──────────────────────────────────────────────────────
  const totalStudents  = dashboard?.totalStudents  ?? 0;
  const presentToday   = dashboard?.presentToday   ?? 0;
  const lateToday      = dashboard?.lateToday      ?? 0;
  const absentToday    = dashboard?.absentToday    ?? 0;
  const attendanceRate = dashboard?.attendanceRate ?? 0;
  const recentAtt: any[]  = dashboard?.recentAttendance ?? [];
  const classBreak: any[] = dashboard?.classes ?? [];
  const trends: any[]     = dashboard?.trends  ?? [];

  const feedData = feedFilter === 'all'
    ? recentAtt
    : recentAtt.filter((r) => r.status === feedFilter);

  // ── Bar chart ─────────────────────────────────────────────────
  const chartSlice = trends.slice(-7);
  const barColors  = chartSlice.map((t) =>
    t.percentage >= 90 ? 'rgba(27,79,216,0.82)' : t.percentage >= 75 ? 'rgba(217,119,6,0.82)' : 'rgba(220,38,38,0.82)'
  );
  const barData = {
    labels: chartSlice.map((t) => new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
    datasets: [{
      label: 'Attendance %',
      data: chartSlice.map((t) => t.percentage),
      backgroundColor: barColors,
      borderColor: barColors.map((c) => c.replace('0.82', '1')),
      borderWidth: 1.5,
      borderRadius: 8,
      borderSkipped: false,
    }],
  };
  const barOptions: any = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: isDark ? 'rgba(10,22,40,0.95)' : 'rgba(248,251,255,0.98)',
        titleColor: isDark ? 'rgba(255,255,255,0.9)' : '#0f172a',
        bodyColor: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.70)',
        borderColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.10)',
        borderWidth: 1,
        padding: 10, callbacks: { label: (c: any) => ` ${c.parsed.y.toFixed(1)}%` },
      },
    },
    scales: {
      x: {
        grid: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)' },
        ticks: { color: isDark ? 'rgba(255,255,255,0.42)' : 'rgba(15,23,42,0.50)', font: { size: 11 } },
      },
      y: {
        min: 0, max: 100,
        grid: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)' },
        ticks: { color: isDark ? 'rgba(255,255,255,0.42)' : 'rgba(15,23,42,0.50)', font: { size: 11 }, callback: (v: any) => `${v}%` },
      },
    },
  };

  // ── Skeleton ──────────────────────────────────────────────────
  if (loading && !dashboard) {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="skeleton h-7 w-52 rounded-xl" />
          <div className="skeleton h-9 w-64 rounded-xl" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 skeleton h-64 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-slide-up">

      {/* ── Header row ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">{t('dashboard.title')}</h1>
          <p className="text-[11px] text-white/35 mt-0.5">
            Updated {lastRefresh.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="glass-panel rounded-xl p-1 flex gap-0.5">
            {(['today','week','month','year'] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)}
                className={clsx('period-tab', period === p && 'period-tab-active')}>
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <button onClick={handleRefresh} title="Refresh"
            className="p-2 rounded-xl glass-panel text-white/45 hover:text-white transition-all">
            <RefreshCw className={clsx('w-4 h-4', refreshing && 'animate-spin')} />
          </button>
          <button onClick={handleExport} disabled={exporting} title={t('dashboard.export')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel text-white/65 hover:text-white transition-all disabled:opacity-40">
            {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span className="text-[12px] font-medium hidden sm:block">{t('dashboard.export')}</span>
          </button>
        </div>
      </div>

      {/* ── Stat cards ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        <div className="scard-green p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-green-400/70">{t('dashboard.present')}</p>
              <p className="text-3xl font-bold text-white mt-1">{presentToday.toLocaleString()}</p>
              <p className="text-[11px] text-white/35 mt-1">of {totalStudents} students</p>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'rgba(22,163,74,0.2)' }}>
              <UserCheck className="w-5 h-5 text-green-400" />
            </div>
          </div>
        </div>

        <div className="scard-amber p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400/70">{t('dashboard.late')}</p>
              <p className="text-3xl font-bold text-white mt-1">{lateToday.toLocaleString()}</p>
              <p className="text-[11px] text-white/35 mt-1">arrived late</p>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'rgba(217,119,6,0.2)' }}>
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
          </div>
        </div>

        <div className="scard-red p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-400/70">{t('dashboard.absent')}</p>
              <p className="text-3xl font-bold text-white mt-1">{absentToday.toLocaleString()}</p>
              <p className="text-[11px] text-white/35 mt-1">not present</p>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'rgba(220,38,38,0.2)' }}>
              <UserX className="w-5 h-5 text-red-400" />
            </div>
          </div>
        </div>

        <div className="scard-blue p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400/70">{t('dashboard.attendance_rate')}</p>
              <p className="text-3xl font-bold text-white mt-1">
                {attendanceRate}<span className="text-lg text-white/50">%</span>
              </p>
              <p className="text-[11px] text-white/35 mt-1">attendance rate</p>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'rgba(27,79,216,0.2)' }}>
              <Activity className="w-5 h-5 text-blue-400" />
            </div>
          </div>
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }}>
            <div className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(attendanceRate, 100)}%`,
                background: attendanceRate >= 90 ? '#1B4FD8' : attendanceRate >= 75 ? '#D97706' : '#DC2626',
              }} />
          </div>
        </div>
      </div>

      {/* ── Chart + Live feed ──────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Left: chart + class breakdown */}
        <div className="xl:col-span-2 space-y-5">

          {/* Bar chart */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-[14px] font-bold text-white">{t('dashboard.weekly_trend')}</h3>
                <p className="text-[11px] text-white/38 mt-0.5">7-day rolling percentage</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-white/50">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: 'rgba(27,79,216,0.9)' }} />
                  ≥ 90%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: 'rgba(217,119,6,0.9)' }} />
                  ≥ 75%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: 'rgba(220,38,38,0.9)' }} />
                  &lt; 75%
                </span>
              </div>
            </div>
            <div className="h-52">
              {chartSlice.length > 0 ? (
                <Bar data={barData} options={barOptions} />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-white/22">
                  <BarChart3 className="w-10 h-10 mb-2" />
                  <p className="text-sm">No trend data available yet</p>
                </div>
              )}
            </div>
          </div>

          {/* Class breakdown */}
          {classBreak.length > 0 && (
            <div className="glass-card p-5">
              <h3 className="text-[14px] font-bold text-white mb-4">{t('dashboard.class_breakdown')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {classBreak.slice(0, 8).map((item: any, i: number) => {
                  const pct = item.stats?.percentage ?? null;
                  const color = pct === null ? '#64748b' : pct >= 90 ? '#1B4FD8' : pct >= 75 ? '#D97706' : '#DC2626';
                  return (
                    <div key={item.class?.id || i} className="glass-panel rounded-xl p-3">
                      <div className="flex justify-between mb-1.5">
                        <span className="text-[12px] font-semibold text-white/85">{item.class?.name || `Class ${i + 1}`}</span>
                        <span className="text-[12px] font-bold" style={{ color }}>
                          {pct !== null ? `${pct}%` : 'N/A'}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)' }}>
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: pct !== null ? `${Math.min(pct, 100)}%` : '0%', background: color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live feed */}
        <div className="glass-card flex flex-col overflow-hidden" style={{ maxHeight: '600px' }}>
          <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="live-dot" />
              <h3 className="text-[14px] font-bold text-white">{t('dashboard.live_feed')}</h3>
            </div>
            <span className="text-[11px] text-white/35">{recentAtt.length} records</span>
          </div>

          <div className="px-3 py-2 flex gap-1 border-b border-white/[0.05] flex-shrink-0">
            {(['all','Present','Late','Absent'] as const).map((f) => (
              <button key={f} onClick={() => setFeedFilter(f)}
                className={clsx('period-tab text-[11px] px-2.5 py-1', feedFilter === f && 'period-tab-active')}>
                {f === 'all' ? 'All' : f}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto py-1">
            {feedData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-white/22">
                <Activity className="w-8 h-8 mb-2" />
                <p className="text-xs">No records yet today</p>
              </div>
            ) : feedData.map((r: any, i: number) => (
              <div key={r.id || i}
                className="flex items-center gap-3 mx-2 my-0.5 px-2 py-2 rounded-xl hover:bg-white/[0.04] transition-colors">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0"
                  style={{ background: avatarColor(r.studentName || '') }}>
                  {initials(r.studentName || '?')}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-white/90 truncate">{r.studentName}</p>
                  <p className="text-[10px] text-white/38">{fmtTime(r.timestamp)}</p>
                </div>
                <span className={
                  r.status === 'Present' ? 'badge-present' :
                  r.status === 'Late'    ? 'badge-late'    : 'badge-absent'
                }>{r.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Low attendance alerts ──────────────────────────────── */}
      {lowAttendance && lowAttendance.length > 0 && (
        <div className="glass-card p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="p-2 rounded-xl" style={{ background: 'rgba(217,119,6,0.18)' }}>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-white">{t('dashboard.low_attendance_alerts')}</h3>
              <p className="text-[11px] text-white/38">
                {lowAttendance.length} student{lowAttendance.length !== 1 ? 's' : ''} below threshold
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowAttendance.slice(0, 6).map((alert: any, i: number) => {
              const name = alert.studentName
                || (alert.student ? `${alert.student.first_name} ${alert.student.last_name}` : 'Unknown');
              return (
                <div key={i} className="glass-panel rounded-xl p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg,#C0392B,#E74C3C)' }}>
                    {initials(name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-white/88 truncate">{name}</p>
                    <p className="text-[10px] text-white/38">{alert.className || 'N/A'}</p>
                  </div>
                  <span className="text-[13px] font-bold text-red-400">{alert.percentage}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Quick Actions + Upcoming Holidays ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Quick Actions */}
        <div className="glass-card p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="p-2 rounded-xl" style={{ background: 'rgba(27,79,216,0.18)' }}>
              <Zap className="w-4 h-4 text-blue-400" />
            </div>
            <h3 className="text-[14px] font-bold text-white">{t('dashboard.quick_actions')}</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: t('dashboard.mark_attendance'), icon: ClipboardList, path: '/attendance',       color: '#1B4FD8', bg: 'rgba(27,79,216,0.15)' },
              { label: t('dashboard.view_reports'),    icon: FileText,      path: '/reports',           color: '#7c3aed', bg: 'rgba(124,58,237,0.15)' },
              { label: t('dashboard.manage_leaves'),   icon: CalendarOff,   path: '/leaves',            color: '#c2410c', bg: 'rgba(194,65,12,0.15)'  },
              { label: 'Manage Students',              icon: Users,         path: '/students',          color: '#16a34a', bg: 'rgba(22,163,74,0.15)'  },
              { label: 'Import / Export',              icon: Download,      path: '/import-export',     color: '#0891b2', bg: 'rgba(8,145,178,0.15)'  },
              { label: 'Holidays',                     icon: CalendarDays,  path: '/holidays',          color: '#D4AF37', bg: 'rgba(212,175,55,0.15)' },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button key={action.path} onClick={() => navigate(action.path)}
                  className="flex items-center gap-3 p-3 rounded-xl text-left transition-all hover:scale-[1.02] active:scale-[0.98]"
                  style={{ background: action.bg, border: `1px solid ${action.color}30` }}>
                  <div className="p-2 rounded-lg flex-shrink-0" style={{ background: `${action.color}22` }}>
                    <Icon className="w-4 h-4" style={{ color: action.color }} />
                  </div>
                  <span className="text-[12px] font-semibold text-white/85 leading-tight">{action.label}</span>
                  <ChevronRight className="w-3 h-3 text-white/25 ml-auto flex-shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Upcoming Holidays + Leave Summary */}
        <div className="space-y-4">

          {/* Upcoming Holidays */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl" style={{ background: 'rgba(212,175,55,0.18)' }}>
                  <CalendarDays className="w-4 h-4 text-yellow-400" />
                </div>
                <h3 className="text-[14px] font-bold text-white">{t('nav.holidays')}</h3>
              </div>
              <button onClick={() => navigate('/holidays')}
                className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
                View all <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            {upcomingHolidays.length === 0 ? (
              <div className="flex items-center gap-2 text-white/28 py-2">
                <CheckCircle className="w-4 h-4" />
                <span className="text-[12px]">No upcoming holidays</span>
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingHolidays.slice(0, 3).map((h: any, i: number) => (
                  <div key={h.id || i} className="flex items-center gap-3 glass-panel rounded-xl px-3 py-2.5">
                    <div className="text-center flex-shrink-0 w-10">
                      <p className="text-[16px] font-bold text-yellow-400 leading-none">
                        {new Date(h.date).getDate()}
                      </p>
                      <p className="text-[9px] text-white/40 uppercase">
                        {new Date(h.date).toLocaleDateString('en-US', { month: 'short' })}
                      </p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-white/85 truncate">{h.name}</p>
                      <p className="text-[10px] text-white/38 capitalize">{h.type || 'Public Holiday'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Leave Requests summary */}
          <div className="glass-card p-4 flex items-center gap-4">
            <div className="p-3 rounded-2xl" style={{ background: 'rgba(194,65,12,0.18)' }}>
              <CalendarOff className="w-5 h-5 text-orange-400" />
            </div>
            <div className="flex-1">
              <p className="text-[12px] text-white/50 font-medium">Pending Leave Requests</p>
              <p className="text-[22px] font-bold text-white mt-0.5">
                {pendingLeaves}
                <span className="text-[12px] text-white/35 ml-1.5">awaiting review</span>
              </p>
            </div>
            <button onClick={() => navigate('/leaves')}
              className="px-3 py-1.5 rounded-xl text-[12px] font-semibold text-orange-300 transition-all hover:bg-orange-500/15"
              style={{ border: '1px solid rgba(194,65,12,0.35)' }}>
              Review
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
