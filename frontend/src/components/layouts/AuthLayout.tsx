import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { Sun, Moon } from 'lucide-react';

// ── Bikram Sambat helper ──────────────────────────────────────────
const BS_MONTHS_EN = ['Baisakh','Jestha','Ashadh','Shrawan','Bhadra','Ashwin',
                      'Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'];
const BS_MONTHS_NE = ['बैशाख','जेठ','असार','श्रावण','भाद्र','आश्विन',
                      'कार्तिक','मंसिर','पौष','माघ','फाल्गुन','चैत्र'];
const EARLY: Record<number,number> = {1:8,2:9,3:10,4:11,5:0,6:1,7:2,8:3,9:4,10:5,11:6,12:7};
const LATE:  Record<number,number> = {1:9,2:10,3:11,4:0,5:1,6:2,7:3,8:4,9:5,10:6,11:7,12:8};

function toBSDate(d: Date, lang: string) {
  const day = d.getDate(), mon = d.getMonth() + 1, yr = d.getFullYear();
  const late    = day >= 14;
  const bsYear  = late ? yr + 57 : yr + 56;
  const bsDay   = late ? day - 13 : day + 17;
  const bsMonth = late ? LATE[mon] : EARLY[mon];
  const months  = lang === 'ne' ? BS_MONTHS_NE : BS_MONTHS_EN;
  return `${months[bsMonth]} ${bsDay}, ${bsYear} BS`;
}

export function AuthLayout() {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const now     = new Date();
  const bsDate  = toBSDate(now, i18n.language);
  const adDate  = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const isNe    = i18n.language === 'ne';

  const isDark      = theme === 'dark';
  const toggleColor = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(15,23,42,0.60)';
  const toggleBorder = isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.13)';

  return (
    <div
      className="min-h-screen relative overflow-hidden flex flex-col"
      style={{
        background: theme === 'dark'
          ? 'linear-gradient(135deg, #030B1A 0%, #0A1628 40%, #0D2137 70%, #030B1A 100%)'
          : 'linear-gradient(135deg, #EBF4FF 0%, #F0F7FF 40%, #E8EDF8 70%, #EBF4FF 100%)',
        fontFamily: isNe ? "'Noto Sans Devanagari', sans-serif" : undefined,
      }}
    >
      {/* ── Ambient orbs ─────────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="orb-1 animate-float absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(27,79,216,0.20) 0%, transparent 70%)', filter: 'blur(80px)' }} />
        <div className="orb-2 animate-float-2 absolute -bottom-40 -right-32 w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(192,57,43,0.16) 0%, transparent 70%)', filter: 'blur(70px)' }} />
        <div className="orb-3 animate-float-3 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(212,175,55,0.10) 0%, transparent 70%)', filter: 'blur(60px)' }} />
      </div>

      {/* ── Top bar ──────────────────────────────────────────── */}
      <header className="relative z-10 glass-header flex items-center justify-between px-6 py-3">
        {/* Left: Nepal Govt branding */}
        <div className="flex items-center gap-3">
          <div className="nepal-emblem">🏛</div>
          <div className="leading-tight">
            <p className="text-[11px] font-bold tracking-widest uppercase text-gold">
              {t('app.govt')}
            </p>
          <p className="text-[10px] font-medium tracking-wide"
              style={{ color: isDark ? 'rgba(255,255,255,0.50)' : 'rgba(15,23,42,0.55)' }}>
              {t('app.ministry')}
            </p>
          </div>
        </div>

        {/* Center: BS date */}
        <div className="hidden md:flex flex-col items-center">
          <p className="text-[12px] font-bold text-gold">{bsDate}</p>
          <p className="text-[10px] mt-0.5" style={{ color: isDark ? 'rgba(255,255,255,0.40)' : 'rgba(15,23,42,0.50)' }}>{adDate}</p>
        </div>

        {/* Right: toggles */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => i18n.changeLanguage(isNe ? 'en' : 'ne')}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all hover:bg-white/10"
            style={{ color: toggleColor, border: toggleBorder }}
          >
            {isNe ? 'EN' : 'नेपाली'}
          </button>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl transition-all hover:bg-white/10"
            style={{ color: toggleColor }}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark'
              ? <Sun className="w-4 h-4 text-yellow-300/80" />
              : <Moon className="w-4 h-4 text-blue-400" />
            }
          </button>
        </div>
      </header>

      {/* ── Main content ─────────────────────────────────────── */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">

          {/* School emblem + title */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-4"
              style={{
                background: 'linear-gradient(135deg, rgba(27,79,216,0.25), rgba(27,79,216,0.10))',
                border: '1px solid rgba(27,79,216,0.35)',
                boxShadow: '0 0 40px rgba(27,79,216,0.20)',
              }}>
              <span className="text-4xl select-none">🏫</span>
            </div>
            <h1 className="text-[22px] font-bold text-white tracking-tight leading-tight">
              {t('app.name')}
            </h1>
            <p className="text-[12px] text-white/45 mt-1 tracking-wide">{t('app.tagline')}</p>
          </div>

          {/* Glass form card */}
          <div className="glass-card p-8 rounded-2xl">
            <Outlet />
          </div>

          {/* Footer */}
          <p className="text-center text-[11px] text-white/25 mt-6">
            © {new Date().getFullYear()} {t('app.govt')} · {t('app.ministry')}
          </p>
        </div>
      </main>
    </div>
  );
}
