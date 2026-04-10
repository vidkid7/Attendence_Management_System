import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { verifyMFA } from '../../store/slices/authSlice';
import { Shield, KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function MFAPage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { mfaUserId, loading } = useAppSelector((state) => state.auth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaUserId) return navigate('/login');

    const result = await dispatch(verifyMFA({
      userId: mfaUserId,
      code,
      sessionToken: '',
    }));

    if (verifyMFA.fulfilled.match(result)) {
      navigate('/dashboard');
    } else {
      setError(t('auth.invalid_code', 'Invalid verification code'));
    }
  };

  return (
    <div>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/30 to-blue-700/30 border border-blue-400/30 mb-3">
          <Shield className="w-7 h-7 text-blue-400" />
        </div>
        <h2 className="text-2xl font-bold text-white">{t('auth.mfa_title')}</h2>
        <p className="text-white/60 mt-1 text-sm">{t('auth.mfa_subtitle')}</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/20 border border-red-400/30 text-red-300 text-sm flex items-center gap-2">
          <span>⚠</span> {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="relative">
          <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className="glass-input w-full text-center text-2xl tracking-widest px-10 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
            placeholder="000000"
            autoFocus
          />
        </div>

        <button
          type="submit"
          disabled={loading || code.length !== 6}
          className="w-full py-3 rounded-xl font-semibold text-white transition-all duration-200
            bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600
            disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
        >
          {loading ? t('auth.verifying') : t('auth.verify')}
        </button>
      </form>
    </div>
  );
}
