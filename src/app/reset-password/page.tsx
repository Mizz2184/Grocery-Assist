'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Lock, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const { t } = useAppContext();

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.location.hash && !window.location.search) {
      setError(
        t(
          'Open this page from the reset link in your email.',
          'Abre esta página desde el enlace de recuperación en tu correo.'
        )
      );
    }
  }, [t]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t('Passwords do not match.', 'Las contraseñas no coinciden.'));
      return;
    }
    if (password.length < 6) {
      setError(
        t(
          'Password must be at least 6 characters long.',
          'La contraseña debe tener al menos 6 caracteres.'
        )
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => router.push('/login'), 2000);
    } catch (err: any) {
      setError(
        err?.message ||
          t('Failed to update password.', 'No se pudo actualizar la contraseña.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar title={t('New password', 'Nueva contraseña')} />

      <div className="flex-1 px-5 pb-8">
        <p className="t-body mt-1 mb-6">
          {t('Choose a new password for your Shop Assist account.', 'Elige una nueva contraseña para tu cuenta.')}
        </p>

        {error && (
          <div className="mb-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
            {error}
          </div>
        )}

        {success && (
          <div className="sa-mintbar mb-4">
            <span className="lead">
              <Check size={18} strokeWidth={2.6} />
            </span>
            <div className="text-[13px]">
              <b className="block text-[var(--ink)]">{t('Password updated', 'Contraseña actualizada')}</b>
              <span className="text-[var(--ink-muted)]">{t('Redirecting to log in…', 'Redirigiendo…')}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('New password', 'Nueva contraseña')}
            </label>
            <div className="sa-input-wrap">
              <Lock size={20} className="text-[var(--ink-muted)] flex-none" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('Confirm password', 'Confirmar contraseña')}
            </label>
            <div className="sa-input-wrap">
              <Lock size={20} className="text-[var(--ink-muted)] flex-none" />
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="sa-btn sa-btn-primary">
            {loading ? t('Updating…', 'Actualizando…') : t('Update password', 'Actualizar contraseña')}
          </button>
        </form>

        <p className="text-center mt-5">
          <Link href="/login" className="text-[14px] font-semibold text-[var(--brand-green)]">
            {t('Back to log in', 'Volver a iniciar sesión')}
          </Link>
        </p>
      </div>
    </div>
  );
}
