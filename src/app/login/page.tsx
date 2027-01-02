'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff, ShoppingBag } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import TopBar from '@/components/mobile/TopBar';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { user, signIn } = useAuth();
  const { t } = useAppContext();

  useEffect(() => {
    if (user) {
      let target = '/dashboard';
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const redirect = params.get('redirect') || '';
        // Only allow safe internal paths (prevent open redirects)
        if (redirect.startsWith('/') && !redirect.startsWith('//')) {
          target = redirect;
        } else {
          const pendingInvite = localStorage.getItem('pendingInvitation');
          if (pendingInvite) {
            target = `/family/invitations/${pendingInvite}`;
          }
        }
      }
      router.replace(target);
    }
  }, [user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error } = await signIn(email.trim(), password);
      if (error) throw error;
    } catch (err: any) {
      setError(
        err?.message ||
          t('Invalid email or password. Please try again.', 'Correo o contraseña incorrectos.')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;
    } catch (err: any) {
      setError(
        err?.message ||
          t('Failed to sign in with Google.', 'No se pudo iniciar sesión con Google.')
      );
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar onBack={() => router.push('/')} />

      <div className="flex-1 px-5 pb-8 flex flex-col">
        <div className="w-12 h-12 rounded-[12px] bg-[var(--brand-green)] text-white grid place-items-center mb-4">
          <ShoppingBag size={24} strokeWidth={2.2} />
        </div>

        <h1 className="t-title text-[26px]">{t('Welcome back', 'Bienvenido')}</h1>
        <p className="t-body mt-1.5 mb-6">
          {t(
            'Log in to see your lists and today’s best prices.',
            'Inicia sesión para ver tus listas y los mejores precios de hoy.'
          )}
        </p>

        {error && (
          <div className="mb-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3.5">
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

          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('Password', 'Contraseña')}
            </label>
            <div className="sa-input-wrap">
              <Lock size={20} className="text-[var(--ink-muted)] flex-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[var(--ink-muted)] w-11 h-11 -mr-2 grid place-items-center"
                aria-label={t('Toggle password visibility', 'Mostrar contraseña')}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <div className="text-right pt-0.5 pb-2">
            <Link
              href="/forgot-password"
              className="text-[14px] font-semibold text-[var(--brand-green)]"
            >
              {t('Forgot password?', '¿Olvidaste tu contraseña?')}
            </Link>
          </div>

          <button type="submit" disabled={loading} className="sa-btn sa-btn-primary">
            {loading ? t('Logging in…', 'Iniciando…') : t('Log in', 'Iniciar sesión')}
          </button>
        </form>

        <div className="flex items-center gap-3 text-[var(--ink-muted)] text-[12px] my-5 before:content-[''] before:flex-1 before:h-px before:bg-[var(--border)] after:content-[''] after:flex-1 after:h-px after:bg-[var(--border)]">
          {t('or continue with', 'o continúa con')}
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading}
          className="sa-btn sa-btn-ghost"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5z"
            />
            <path
              fill="#34A853"
              d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22z"
            />
            <path
              fill="#FBBC05"
              d="M6.2 13.6a6 6 0 0 1 0-3.9V7H2.7a10 10 0 0 0 0 9z"
            />
            <path
              fill="#EA4335"
              d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.7 7l3.5 2.7C7 7.8 9.3 6 12 6z"
            />
          </svg>
          <span>
            {googleLoading
              ? t('Connecting…', 'Conectando…')
              : t('Continue with Google', 'Continuar con Google')}
          </span>
        </button>

        <p className="text-center mt-auto pt-6 text-[14px] text-[var(--ink-muted)]">
          {t('New to Shop Assist?', '¿Nuevo en Shop Assist?')}{' '}
          <Link href="/register" className="font-bold text-[var(--brand-green)]">
            {t('Create account', 'Crear cuenta')}
          </Link>
        </p>

        <p className="text-center mt-2 text-[12px] text-[var(--ink-muted)]">
          <Link href="/privacy" className="underline">
            {t('Privacy Policy', 'Política de Privacidad')}
          </Link>
          {' · '}
          <Link href="/terms" className="underline">
            {t('Terms', 'Términos')}
          </Link>
        </p>
      </div>
    </div>
  );
}
