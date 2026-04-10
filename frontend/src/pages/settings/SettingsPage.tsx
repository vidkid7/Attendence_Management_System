import { useAppSelector } from '../../store/hooks';
import { useState } from 'react';
import { authApi, notificationsApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Lock, Bell, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';

const PREF_KEYS = [
  { key: 'low_attendance', label: 'Low Attendance Alerts' },
  { key: 'leave_updates', label: 'Leave Request Updates' },
  { key: 'device_offline', label: 'Device Offline Alerts' },
  { key: 'attendance_corrections', label: 'Attendance Corrections' },
] as const;

export function SettingsPage() {
  const { user } = useAppSelector((state) => state.auth);
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [mfaSetup, setMfaSetup] = useState<any>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    low_attendance: true,
    leave_updates: true,
    device_offline: true,
    attendance_corrections: true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) { toast.error('Passwords do not match'); return; }
    try {
      await authApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      toast.success('Password changed');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleSetupMFA = async () => {
    try {
      const res = await authApi.setupMFA();
      setMfaSetup(res.data);
    } catch { toast.error('Failed to setup MFA'); }
  };

  const handleVerifyMFA = async () => {
    if (!mfaSetup?.userId && !user?.id) { toast.error('Session error, please log in again'); return; }
    try {
      await authApi.verifyMFA(
        mfaSetup?.userId || user?.id || '',
        mfaCode,
        mfaSetup?.sessionToken || '',
      );
      toast.success('MFA enabled successfully');
      setMfaSetup(null);
      setMfaCode('');
    } catch { toast.error('Invalid verification code'); }
  };

  const handlePrefChange = async (key: string, value: boolean) => {
    const newPrefs = { ...prefs, [key]: value };
    setPrefs(newPrefs);
    setSavingPrefs(true);
    try {
      await notificationsApi.updatePreferences(newPrefs);
    } catch { toast.error('Failed to save preferences'); setPrefs(prefs); }
    finally { setSavingPrefs(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold">{t('settings.title')}</h1>

      {/* Change Password */}
      <div className="glass-card p-6">
        <h3 className="font-semibold flex items-center gap-2 mb-4">
          <Lock className="w-4 h-4 text-blue-400" /> {t('settings.change_password')}
        </h3>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <input type="password" placeholder={t('settings.current_password')} value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            className="glass-input w-full px-3 py-2 rounded-lg" required />
          <input type="password" placeholder={t('settings.new_password')} value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            className="glass-input w-full px-3 py-2 rounded-lg" required minLength={8} />
          <input type="password" placeholder={t('settings.confirm_password')} value={pwForm.confirmPassword}
            onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
            className="glass-input w-full px-3 py-2 rounded-lg" required minLength={8} />
          <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{background:'linear-gradient(135deg,#1B4FD8,#2563EB)'}}>
            {t('settings.update_password')}
          </button>
        </form>
      </div>

      {/* 2FA */}
      <div className="glass-card p-6">
        <h3 className="font-semibold flex items-center gap-2 mb-4">
          <Smartphone className="w-4 h-4 text-purple-400" /> {t('settings.two_factor')}
        </h3>
        {!mfaSetup ? (
          <div>
            <p className="text-sm opacity-60 mb-3">{t('settings.mfa_hint')}</p>
            <button onClick={handleSetupMFA}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
              style={{background:'linear-gradient(135deg,#7c3aed,#6d28d9)'}}>
              {(user as any)?.mfa_enabled ? t('settings.reconfigure_mfa') : t('settings.enable_mfa')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm opacity-70">{t('settings.scan_qr')}</p>
            {mfaSetup.qrCodeUrl && (
              <div className="glass-panel p-4 rounded-xl flex items-center justify-center">
                <img src={mfaSetup.qrCodeUrl} alt="QR Code" className="w-40 h-40" />
              </div>
            )}
            <div className="glass-panel p-3 rounded-xl">
              <code className="text-xs break-all opacity-70">{mfaSetup.secret}</code>
            </div>
            <div className="flex gap-2">
              <input type="text" placeholder={t('settings.enter_code')} value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="glass-input flex-1 px-3 py-2 rounded-lg" maxLength={6} />
              <button onClick={handleVerifyMFA}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{background:'linear-gradient(135deg,#1B4FD8,#2563EB)'}}>
                {t('settings.verify')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="glass-card p-6">
        <h3 className="font-semibold flex items-center gap-2 mb-4">
          <Bell className="w-4 h-4 text-amber-400" />
          {t('settings.notification_prefs')}
          {savingPrefs && <span className="text-xs opacity-50 ml-2">Saving...</span>}
        </h3>
        <div className="space-y-3">
          {PREF_KEYS.map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between cursor-pointer">
              <span className="text-sm opacity-80">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key] ?? true}
                onChange={(e) => handlePrefChange(key, e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Theme */}
      <div className="glass-card p-6">
        <h3 className="font-semibold mb-4">{t('settings.theme')}</h3>
        <div className="flex gap-3">
          <button
            onClick={() => theme !== 'dark' && toggleTheme()}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
              theme === 'dark'
                ? 'text-white border-blue-500/50 bg-blue-600/20'
                : 'opacity-50 border-white/10 glass-panel'
            }`}
          >
            🌙 {t('settings.dark_theme')}
          </button>
          <button
            onClick={() => theme !== 'light' && toggleTheme()}
            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
              theme === 'light'
                ? 'text-blue-700 border-blue-400/50 bg-blue-50'
                : 'opacity-50 border-white/10 glass-panel'
            }`}
          >
            ☀️ {t('settings.light_theme')}
          </button>
        </div>
      </div>
    </div>
  );
}

