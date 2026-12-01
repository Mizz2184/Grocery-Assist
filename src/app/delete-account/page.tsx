'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trash2, Check, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';
import { useToast } from '@/hooks/use-toast';

export default function DeleteAccountPage() {
  const router = useRouter();
  const { user, signIn, signOut, getAccessToken } = useAuth();
  const { t } = useAppContext();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignInFirst = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await signIn(email.trim(), password);
      if (error) throw error;
    } catch (err: any) {
      setError(err?.message || t('Invalid credentials.', 'Credenciales incorrectas.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setLoading(true);
    setError(null);

    try {
      const token = await getAccessToken();
      if (!token) throw new Error(t('Please sign in first.', 'Inicia sesión primero.'));

      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not delete account');

      await signOut();
      setDeleted(true);
      toast({ title: t('Account deleted', 'Cuenta eliminada') });
    } catch (err: any) {
      setError(err?.message || t('Could not delete account.', 'No se pudo eliminar la cuenta.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar title={t('Delete account', 'Eliminar cuenta')} />

      <div className="px-4 pb-10">
        <div className="bg-[var(--surface)] rounded-[20px] p-5">
          <div className="w-12 h-12 rounded-[14px] bg-[var(--coral)] text-[var(--discount)] grid place-items-center mb-3">
            <Trash2 size={22} />
          </div>

          <h1 className="t-title text-[22px]">
            {t('Delete your Shop Assist account', 'Eliminar tu cuenta de Shop Assist')}
          </h1>
          <p className="t-body mt-1.5 mb-5">
            {t(
              'Deleting your account permanently erases your profile, personal grocery lists, and family memberships.',
              'Al eliminar tu cuenta se borran permanentemente tu perfil, listas de compras y membresías familiares.'
            )}
          </p>

          {error && (
            <div className="mb-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
              {error}
            </div>
          )}

          {deleted ? (
            <div className="space-y-4">
              <div className="sa-mintbar">
                <span className="lead">
                  <Check size={18} strokeWidth={2.5} />
                </span>
                <div className="text-[13px]">
                  <b className="block text-[var(--ink)]">
                    {t('Account deleted', 'Cuenta eliminada')}
                  </b>
                  <span className="text-[var(--ink-muted)]">
                    {t('Your data has been removed.', 'Tus datos han sido eliminados.')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="sa-btn sa-btn-primary"
              >
                {t('Return home', 'Volver al inicio')}
              </button>
            </div>
          ) : user ? (
            <div className="space-y-4">
              <div className="rounded-[16px] bg-[var(--canvas)] px-4 py-3 text-[13px]">
                <span className="t-meta block">{t('Signed in as', 'Sesión iniciada como')}</span>
                <b className="text-[var(--ink)]">{user.email}</b>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
                  {t('Type DELETE to confirm', 'Escribe DELETE para confirmar')}
                </label>
                <div className="sa-input-wrap">
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={loading || confirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDelete}
                className="sa-btn sa-btn-danger"
              >
                {loading
                  ? t('Deleting account…', 'Eliminando cuenta…')
                  : t('Delete account permanently', 'Eliminar cuenta definitivamente')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignInFirst} className="space-y-3.5">
              <p className="text-[13px] font-semibold text-[var(--ink)]">
                {t(
                  'Sign in to verify ownership before deleting your account:',
                  'Inicia sesión para verificar tu identidad antes de eliminar tu cuenta:'
                )}
              </p>
              <div className="sa-input-wrap">
                <Mail size={20} className="text-[var(--ink-muted)] flex-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                />
              </div>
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
              <button type="submit" disabled={loading} className="sa-btn sa-btn-primary">
                {loading ? t('Signing in…', 'Iniciando…') : t('Verify & continue', 'Verificar')}
              </button>
              <p className="text-center text-[13px] text-[var(--ink-muted)] pt-2">
                {t('Need help?', '¿Necesitas ayuda?')}{' '}
                <Link href="/privacy" className="text-[var(--brand-green)] font-semibold">
                  {t('Privacy Policy', 'Política de Privacidad')}
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
