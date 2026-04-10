import { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { logout, fetchCurrentUser } from '../../store/slices/authSlice';
import { fetchNotifications } from '../../store/slices/notificationsSlice';
import { connectSocket, disconnectSocket } from '../../services/socket';
import { useTheme } from '../../contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, ClipboardList, BarChart3, Users, Fingerprint,
  FileText, CalendarOff, CalendarDays, Bell, Settings, LogOut,
  Menu, X, School, Building2, Upload, Shield, ChevronDown,
  ChevronRight, User, Sun, Moon,
} from 'lucide-react';
import clsx from 'clsx';

// ── Bikram Sambat conversion (valid for 2000–2050 CE) ────────────
const BS_MONTHS = ['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin',
                   'Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'];
const EARLY: Record<number,number> = {1:8,2:9,3:10,4:11,5:0,6:1,7:2,8:3,9:4,10:5,11:6,12:7};
const LATE:  Record<number,number> = {1:9,2:10,3:11,4:0,5:1,6:2,7:3,8:4,9:5,10:6,11:7,12:8};

function toBikramSambat(date: Date) {
  const d = date.getDate(), m = date.getMonth() + 1, y = date.getFullYear();
  const isLate   = d >= 14;
  const bsYear   = isLate ? y + 57 : y + 56;
  const bsDay    = isLate ? d - 13 : d + 17;
  const bsMonth  = isLate ? LATE[m] : EARLY[m];
  return { year: bsYear, day: bsDay, monthName: BS_MONTHS[bsMonth] };
}

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen]   = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [currentTime, setCurrentTime]   = useState(new Date());
  const dispatch   = useAppDispatch();
  const navigate   = useNavigate();
  const location   = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { t, i18n } = useTranslation();
  const { user }         = useAppSelector((s) => s.auth);
  const { unreadCount }  = useAppSelector((s) => s.notifications);

  useEffect(() => {
    dispatch(fetchCurrentUser());
    dispatch(fetchNotifications({}));
    connectSocket();
    const tick = setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => { disconnectSocket(); clearInterval(tick); };
  }, [dispatch]);

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/login');
  };

  // ── Navigation groups per role (using t() for translations) ────
  const navGroups: Record<string, Array<{ section: string; items: Array<{ path: string; label: string; icon: any }> }>> = {
    Platform_Admin: [
      { section: t('nav.overview', 'Overview'), items: [
        { path: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
      ]},
      { section: t('nav.management', 'Management'), items: [
        { path: '/tenants',  label: t('nav.tenants'),  icon: Building2 },
        { path: '/schools',  label: t('nav.schools'),  icon: School },
        { path: '/users',    label: t('nav.users'),    icon: Users },
      ]},
      { section: 'Insights', items: [
        { path: '/analytics',  label: t('nav.analytics'),  icon: BarChart3 },
        { path: '/reports',    label: t('nav.reports'),    icon: FileText },
        { path: '/audit-logs', label: t('nav.audit_logs'), icon: Shield },
      ]},
      { section: 'System', items: [
        { path: '/devices',  label: t('nav.devices'),  icon: Fingerprint },
        { path: '/settings', label: t('nav.settings'), icon: Settings },
      ]},
    ],
    Municipality_Admin: [
      { section: t('nav.overview', 'Overview'), items: [
        { path: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
      ]},
      { section: t('nav.management', 'Management'), items: [
        { path: '/schools', label: t('nav.schools'), icon: School },
        { path: '/users',   label: t('nav.users'),   icon: Users },
      ]},
      { section: 'Insights', items: [
        { path: '/analytics',  label: t('nav.analytics'),  icon: BarChart3 },
        { path: '/reports',    label: t('nav.reports'),    icon: FileText },
        { path: '/audit-logs', label: t('nav.audit_logs'), icon: Shield },
      ]},
      { section: 'System', items: [
        { path: '/devices',   label: t('nav.devices'),   icon: Fingerprint },
        { path: '/holidays',  label: t('nav.holidays'),  icon: CalendarDays },
        { path: '/settings',  label: t('nav.settings'),  icon: Settings },
      ]},
    ],
    School_Admin: [
      { section: t('nav.overview', 'Overview'), items: [
        { path: '/dashboard',  label: t('nav.dashboard'),  icon: LayoutDashboard },
        { path: '/attendance', label: t('nav.attendance'), icon: ClipboardList },
      ]},
      { section: 'Academic', items: [
        { path: '/students', label: t('nav.students'), icon: Users },
        { path: '/staff',    label: t('nav.staff'),    icon: Users },
        { path: '/classes',  label: t('nav.classes'),  icon: School },
      ]},
      { section: 'Insights', items: [
        { path: '/analytics', label: t('nav.analytics'), icon: BarChart3 },
        { path: '/reports',   label: t('nav.reports'),   icon: FileText },
      ]},
      { section: t('nav.administration', 'Administration'), items: [
        { path: '/leaves',         label: t('nav.leaves'),        icon: CalendarOff },
        { path: '/holidays',       label: t('nav.holidays'),      icon: CalendarDays },
        { path: '/devices',        label: t('nav.devices'),       icon: Fingerprint },
        { path: '/import-export',  label: t('nav.import_export'), icon: Upload },
        { path: '/users',          label: t('nav.users'),         icon: Users },
        { path: '/settings',       label: t('nav.settings'),      icon: Settings },
      ]},
    ],
    Teacher: [
      { section: t('nav.overview', 'Overview'), items: [
        { path: '/dashboard',          label: t('nav.dashboard'),           icon: LayoutDashboard },
        { path: '/attendance',         label: t('nav.attendance'),          icon: ClipboardList },
        { path: '/attendance/history', label: t('nav.attendance_history'),  icon: ClipboardList },
      ]},
      { section: 'Insights', items: [
        { path: '/analytics', label: t('nav.analytics'), icon: BarChart3 },
        { path: '/reports',   label: t('nav.reports'),   icon: FileText },
      ]},
      { section: 'Personal', items: [
        { path: '/leaves',   label: t('nav.leaves'),   icon: CalendarOff },
        { path: '/settings', label: t('nav.settings'), icon: Settings },
      ]},
    ],
    Student: [
      { section: t('nav.overview', 'Overview'), items: [
        { path: '/dashboard',          label: t('nav.dashboard'),          icon: LayoutDashboard },
        { path: '/attendance/history', label: t('nav.attendance_history'), icon: ClipboardList },
      ]},
      { section: 'Personal', items: [
        { path: '/analytics',     label: t('nav.analytics'),     icon: BarChart3 },
        { path: '/leaves',        label: t('nav.leaves'),        icon: CalendarOff },
        { path: '/notifications', label: t('nav.notifications'), icon: Bell },
        { path: '/settings',      label: t('nav.settings'),      icon: Settings },
      ]},
    ],
  };

  const groups       = navGroups[user?.role || 'Student'] || navGroups.Student;
  const bs           = toBikramSambat(currentTime);
  const adDate       = currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const timeStr      = currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const roleLabel    = (user?.role || 'User').replace(/_/g, ' ');
  const displayName  = user?.full_name || user?.email || 'User';
  const initials     = displayName.trim().split(/\s+/).map((p: string) => p[0]).slice(0, 2).join('').toUpperCase();

  const isDark      = theme === 'dark';
  const toggleColor = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(15,23,42,0.60)';
  const toggleBorder = isDark ? '1px solid rgba(255,255,255,0.09)' : '1px solid rgba(0,0,0,0.13)';

  return (
    <div className="min-h-screen"
      style={{
        background: isDark
          ? 'linear-gradient(135deg, #030B1A 0%, #0A1628 40%, #0D2137 70%, #030B1A 100%)'
          : 'linear-gradient(135deg, #EBF4FF 0%, #F0F7FF 40%, #E8EDF8 70%, #EBF4FF 100%)',
      }}
    >

      {/* ── Ambient animated orbs ──────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="orb-1 animate-float absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full"
          style={{ background: isDark ? 'radial-gradient(circle, rgba(27,79,216,0.22) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(27,79,216,0.13) 0%, transparent 70%)', filter: 'blur(64px)' }} />
        <div className="orb-2 animate-float-2 absolute -bottom-32 -right-24 w-[420px] h-[420px] rounded-full"
          style={{ background: isDark ? 'radial-gradient(circle, rgba(192,57,43,0.18) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(139,92,246,0.11) 0%, transparent 70%)', filter: 'blur(56px)' }} />
        <div className="orb-3 animate-float-3 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full"
          style={{ background: isDark ? 'radial-gradient(circle, rgba(212,175,55,0.12) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(212,175,55,0.10) 0%, transparent 70%)', filter: 'blur(60px)' }} />
      </div>

      {/* ── Mobile overlay ─────────────────────────────────── */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* ══ SIDEBAR ═══════════════════════════════════════════ */}
      <aside className={clsx(
        'glass-sidebar fixed top-0 left-0 z-50 h-full w-64 flex flex-col transition-transform duration-300',
        'lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      )}>

        {/* Branding */}
        <div className="flex items-center justify-between px-4 py-4"
          style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.08)' }}>
          <div className="flex items-center gap-3">
            <div className="nepal-emblem flex-shrink-0">🏛</div>
            <div className="leading-tight">
              <p className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: '#D4AF37' }}>
                नेपाल सरकार
              </p>
              <p className="text-[11px] font-medium tracking-wide" style={{ color: isDark ? 'rgba(255,255,255,0.55)' : 'rgba(15,23,42,0.55)' }}>Govt. of Nepal</p>
            </div>
          </div>
          <button
            className="lg:hidden p-1.5 rounded-lg transition-colors"
            style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(15,23,42,0.45)' }}
            onClick={() => setSidebarOpen(false)}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* BS Date */}
        <div className="px-4 py-2.5"
          style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.06)' }}>
          <p className="text-[12px] font-bold text-gold">{bs.monthName} {bs.day}, {bs.year} BS</p>
          <p className="text-[10px] mt-0.5" style={{ color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(15,23,42,0.45)' }}>{adDate} · {timeStr}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {groups.map((group) => (
            <div key={group.section}>
              <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em]"
                style={{ color: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.38)' }}>
                {group.section}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className={clsx(
                        'flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-200',
                        active ? 'nav-active' : 'nav-inactive',
                      )}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {active && <ChevronRight className="w-3 h-3 opacity-50" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User card */}
        <div className="p-3" style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.08)' }}>
          <div className="glass-panel rounded-xl px-3 py-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #1B4FD8, #1440B3)' }}>
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-semibold truncate" style={{ color: isDark ? '#fff' : '#0f172a' }}>{displayName}</p>
              <p className="text-[10px] truncate" style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(15,23,42,0.50)' }}>{roleLabel}</p>
            </div>
            <button onClick={handleLogout} title={t('nav.logout')}
              className="p-1.5 rounded-lg hover:text-red-400 hover:bg-red-500/10 transition-colors flex-shrink-0"
              style={{ color: isDark ? 'rgba(255,255,255,0.30)' : 'rgba(15,23,42,0.40)' }}>
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ══ MAIN ══════════════════════════════════════════════ */}
      <div className="lg:pl-64 relative z-10">

        {/* Header */}
        <header className="glass-header sticky top-0 z-30 flex items-center justify-between h-14 px-4 gap-4">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-1.5 rounded-xl transition-colors"
              style={{ color: isDark ? 'rgba(255,255,255,0.50)' : 'rgba(15,23,42,0.55)' }}
              onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>

            {/* Live badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full"
              style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.25)' }}>
              <span className="live-dot" />
              <span className="text-[11px] font-semibold text-green-600" style={{ color: isDark ? '#4ade80' : '#16a34a' }}>Live</span>
            </div>

            <span className="hidden md:block text-[13px] font-semibold tracking-wide"
              style={{ color: isDark ? 'rgba(255,255,255,0.70)' : 'rgba(15,23,42,0.70)' }}>
              {t('app.tagline')}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Language toggle */}
            <button
              onClick={() => i18n.changeLanguage(i18n.language === 'ne' ? 'en' : 'ne')}
              className="hidden sm:flex items-center px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all lt-toggle"
              style={{ color: toggleColor, border: toggleBorder }}
            >
              {i18n.language === 'ne' ? 'EN' : 'नेपाली'}
            </button>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl transition-all lt-toggle"
              style={{ color: toggleColor, border: toggleBorder }}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark
                ? <Sun className="w-4 h-4 text-yellow-400" />
                : <Moon className="w-4 h-4 text-blue-500" />
              }
            </button>

            {/* Notifications */}
            <Link to="/notifications"
              className="relative p-2 rounded-xl transition-all"
              style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(15,23,42,0.55)' }}>
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 text-[9px] font-bold text-white rounded-full flex items-center justify-center"
                  style={{ background: '#C0392B' }}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* User dropdown */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl transition-all"
                style={{ color: isDark ? 'rgba(255,255,255,0.85)' : '#0f172a' }}
              >
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, #1B4FD8, #1440B3)' }}>
                  {initials}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-[12px] font-semibold leading-none" style={{ color: isDark ? 'rgba(255,255,255,0.90)' : '#0f172a' }}>{displayName}</p>
                  <p className="text-[10px] leading-none mt-0.5" style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(15,23,42,0.50)' }}>{roleLabel}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5" style={{ color: isDark ? 'rgba(255,255,255,0.30)' : 'rgba(15,23,42,0.40)' }} />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 z-50 rounded-2xl overflow-hidden lt-dropdown"
                    style={{
                      background: isDark ? 'rgba(6,14,32,0.96)' : 'rgba(248,251,255,0.99)',
                      backdropFilter: 'blur(24px)',
                      border: isDark ? '1px solid rgba(255,255,255,0.09)' : '1px solid rgba(0,0,0,0.10)',
                      boxShadow: isDark ? '0 20px 60px rgba(0,0,0,0.55)' : '0 12px 40px rgba(0,0,0,0.14)',
                    }}>
                    <div className="px-4 py-3.5 text-center"
                      style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.08)' }}>
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white mx-auto mb-2"
                        style={{ background: 'linear-gradient(135deg, #1B4FD8, #1440B3)' }}>
                        {initials}
                      </div>
                      <p className="text-sm font-semibold" style={{ color: isDark ? '#fff' : '#0f172a' }}>{displayName}</p>
                      <p className="text-[11px] mt-0.5" style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(15,23,42,0.50)' }}>{user?.email}</p>
                      <span className="mt-2 inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border"
                        style={{ background: 'rgba(27,79,216,0.18)', borderColor: 'rgba(27,79,216,0.35)', color: isDark ? '#93c5fd' : '#1B4FD8' }}>
                        {roleLabel}
                      </span>
                    </div>
                    <div className="py-1">
                      <Link to="/profile" onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] transition-colors"
                        style={{ color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.70)' }}
                        onMouseEnter={e => { e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(27,79,216,0.06)'; e.currentTarget.style.color = isDark ? '#fff' : '#0f172a'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = isDark ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.70)'; }}>
                        <User className="w-4 h-4" /> {t('nav.profile')}
                      </Link>
                      <Link to="/settings" onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] transition-colors"
                        style={{ color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.70)' }}
                        onMouseEnter={e => { e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(27,79,216,0.06)'; e.currentTarget.style.color = isDark ? '#fff' : '#0f172a'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = isDark ? 'rgba(255,255,255,0.65)' : 'rgba(15,23,42,0.70)'; }}>
                        <Settings className="w-4 h-4" /> {t('nav.settings')}
                      </Link>
                    </div>
                    <div className="py-1" style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.08)' }}>
                      <button onClick={handleLogout}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors w-full">
                        <LogOut className="w-4 h-4" /> {t('nav.logout')}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

