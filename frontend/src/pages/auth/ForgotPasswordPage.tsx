import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../services/api';
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.requestPasswordReset(email);
    } catch {}
    setSent(true);
    setLoading(false);
  };

  if (sent) {
    return (
      <div className="text-center py-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-green-500/30 to-emerald-700/30 border border-green-400/30 mb-4">
          <CheckCircle className="w-8 h-8 text-green-400" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">{t('auth.check_email', 'Check Your Email')}</h2>
        <p className="text-white/60 mb-6 text-sm leading-relaxed">
          {t('auth.reset_sent', "If an account exists with that email, we've sent a password reset link.")}
        </p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('auth.back_to_login')}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/30 to-blue-700/30 border border-blue-400/30 mb-3">
          <Mail className="w-7 h-7 text-blue-400" />
        </div>
        <h2 className="text-2xl font-bold text-white">{t('auth.forgot_title')}</h2>
        <p className="text-white/60 mt-1 text-sm">{t('auth.forgot_subtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="glass-input w-full pl-10 pr-4 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
            placeholder={t('auth.email_placeholder')}
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl font-semibold text-white transition-all duration-200
            bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600
            disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
        >
          {loading ? t('auth.sending') : t('auth.send_reset')}
        </button>
      </form>

      <div className="mt-5 text-center">
        <Link to="/login" className="inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          {t('auth.back_to_login')}
        </Link>
      </div>
    </div>
  );
}
