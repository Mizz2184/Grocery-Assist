'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useAppContext();

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSent(false);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
    } catch (err: any) {
      setError(
        err?.message ||
          t('Failed to send reset link. Please try again.', 'No se pudo enviar el enlace.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar />

      <div className="flex-1 px-5 pb-8">
        <div className="w-[88px] h-[88px] rounded-full bg-[var(--mint)] grid place-items-center text-[var(--brand-green)] mt-2 mb-5">
          <Mail size={40} strokeWidth={1.8} />
        </div>

        <h1 className="t-title text-[26px]">{t('Reset your password', 'Restablecer contraseña')}</h1>
        <p className="t-body mt-1.5 mb-6">
          {t(
            'Enter the email you signed up with and we’ll send you a link to choose a new password.',
            'Ingresa tu correo y te enviaremos un enlace para elegir una nueva contraseña.'
          )}
        </p>

        {error && (
          <div className="mb-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('Email', 'Correo electrónico')}
            </label>
            <div className="sa-input-wrap">
              <Mail size={20} className="text-[var(--ink-muted)] flex-none" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
              />
            </div>
          </div>

          {sent && (
            <div className="sa-mintbar">
              <span className="lead">
                <Check size={18} strokeWidth={2.6} />
              </span>
              <div className="text-[13px]">
                <b className="block text-[var(--ink)]">
                  {t('Check your inbox', 'Revisa tu correo')}
                </b>
                <span className="text-[var(--ink-muted)]">
                  {t('We sent a reset link. It expires in 30 minutes.', 'Enviamos un enlace de recuperación.')}
                </span>
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="sa-btn sa-btn-primary">
            {loading ? t('Sending…', 'Enviando…') : t('Send reset link', 'Enviar enlace')}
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
