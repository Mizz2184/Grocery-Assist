'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAppContext } from '@/contexts/AppContext';
import LoadingAnimation from '@/components/LoadingAnimation';

export default function AuthCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { t } = useAppContext();

  useEffect(() => {
    let active = true;

    const handleAuthCallback = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

        const errorParam = searchParams.get('error') || hashParams.get('error');
        const errorDescription =
          searchParams.get('error_description') || hashParams.get('error_description');

        if (errorParam) {
          throw new Error(errorDescription ? `${errorParam}: ${errorDescription}` : errorParam);
        }

        const code = searchParams.get('code');
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        } else if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) throw sessionError;
        } else {
          // Check if Supabase already parsed the URL session automatically
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!session) {
            throw new Error(
              t(
                'No authentication session found in callback URL.',
                'No se encontró sesión de autenticación en el enlace.'
              )
            );
          }
        }

        localStorage.removeItem('codeVerifier');
        const redirectTo = localStorage.getItem('redirectTo') || '/dashboard';
        localStorage.removeItem('redirectTo');

        if (active) {
          router.replace(redirectTo);
        }
      } catch (err: any) {
        console.error('Error in auth callback:', err);
        localStorage.removeItem('codeVerifier');
        localStorage.removeItem('redirectTo');
        if (active) {
          setError(err?.message || t('Authentication failed.', 'Error de autenticación.'));
        }
      }
    };

    handleAuthCallback();
    return () => {
      active = false;
    };
  }, [router, t]);

  if (error) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)] px-5">
        <div className="w-full bg-[var(--surface)] rounded-[24px] p-6 text-center shadow-[var(--shadow-card)]">
          <h2 className="t-title text-[20px] text-[var(--discount)] mb-2">
            {t('Sign-in could not be completed', 'No se pudo completar el inicio de sesión')}
          </h2>
          <p className="t-body mb-5">{error}</p>
          <Link href="/login" className="sa-btn sa-btn-primary">
            {t('Back to log in', 'Volver a iniciar sesión')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)] px-5">
      <LoadingAnimation text={t('Completing sign in…', 'Completando inicio de sesión…')} />
    </div>
  );
}
