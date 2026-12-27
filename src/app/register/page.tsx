'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, Mail, Lock, Eye, EyeOff, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import TopBar from '@/components/mobile/TopBar';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const router = useRouter();
  const { user } = useAuth();
  const { language, setLanguage, t } = useAppContext();

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  const strengthLabel = useMemo(() => {
    if (!password) return '';
    if (strength <= 1) return t('Weak', 'Débil');
    if (strength === 2) return t('Fair', 'Media');
    if (strength === 3) return t('Good', 'Buena');
    return t('Strong', 'Fuerte');
  }, [password, strength, t]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError(
        t(
          'Please agree to the Terms and Privacy Policy.',
          'Acepta los Términos y la Política de Privacidad.'
        )
      );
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
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: { name: fullName.trim(), preferred_language: language },
        },
      });
      if (signUpError) throw signUpError;

      // Supabase returns empty identities when an account already exists for that email
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError(
          t(
            'An account with this email already exists. Please log in instead.',
            'Ya existe una cuenta con este correo. Por favor inicia sesión.'
          )
        );
        return;
      }

      if (data.session) {
        router.replace('/dashboard');
      } else {
        setSuccessMsg(
          t(
            'Account created! Check your email (including Spam) to confirm your address, then log in.',
            '¡Cuenta creada! Revisa tu correo (incluido Spam) para confirmar y luego inicia sesión.'
          )
        );
      }
    } catch (err: any) {
      setError(
        err?.message ||
          t('Failed to create account. Please try again.', 'No se pudo crear la cuenta.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar title={t('Create account', 'Crear cuenta')} />

      <div className="flex-1 px-5 pb-8 flex flex-col">
        <p className="t-body mt-1 mb-5">
          {t(
            'Save lists, track monthly spending and share with your family.',
            'Guarda listas, controla tu gasto mensual y comparte con tu familia.'
          )}
        </p>

        {error && (
          <div className="mb-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="sa-mintbar mb-4">
            <span className="lead">
              <Check size={18} strokeWidth={2.5} />
            </span>
            <div className="text-[13px]">
              <b className="block text-[var(--ink)]">{t('Account created', 'Cuenta creada')}</b>
              <span className="text-[var(--ink-muted)]">{successMsg}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-3.5">
          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('Full name', 'Nombre completo')}
            </label>
            <div className="sa-input-wrap">
              <User size={20} className="text-[var(--ink-muted)] flex-none" />
              <input
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('Your name', 'Tu nombre')}
              />
            </div>
          </div>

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
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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
            {password.length > 0 && (
              <div className="flex items-center gap-1.5 mt-2">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`flex-1 h-1 rounded-full ${
                      strength >= step ? 'bg-[var(--brand-green)]' : 'bg-[var(--border)]'
                    }`}
                  />
                ))}
                <span className="t-meta ml-1.5">{strengthLabel}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
              {t('Preferred language', 'Idioma preferido')}
            </label>
            <div className="sa-seg">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={language === 'en' ? 'on' : ''}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('es')}
                className={language === 'es' ? 'on' : ''}
              >
                Español
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-6 h-6 rounded-[8px] border-2 grid place-items-center flex-none transition-colors ${
                acceptedTerms
                  ? 'bg-[var(--brand-green)] border-[var(--brand-green)] text-white'
                  : 'bg-[var(--surface)] border-[var(--border)]'
              }`}
            >
              {acceptedTerms && <Check size={14} strokeWidth={3} />}
            </span>
            <span className="text-[13px] text-[var(--ink-muted)] leading-snug">
              {t('I agree to the', 'Acepto los')}{' '}
              <Link href="/terms" className="font-bold text-[var(--ink)] underline">
                {t('Terms', 'Términos')}
              </Link>{' '}
              {t('and', 'y la')}{' '}
              <Link href="/privacy" className="font-bold text-[var(--ink)] underline">
                {t('Privacy Policy', 'Política de Privacidad')}
              </Link>
              .
            </span>
          </label>

          <button type="submit" disabled={loading} className="sa-btn sa-btn-primary">
            {loading ? t('Creating account…', 'Creando cuenta…') : t('Create account', 'Crear cuenta')}
          </button>
        </form>

        <p className="text-center mt-5 text-[14px] text-[var(--ink-muted)]">
          {t('Have an account?', '¿Ya tienes cuenta?')}{' '}
          <Link href="/login" className="font-bold text-[var(--brand-green)]">
            {t('Log in', 'Iniciar sesión')}
          </Link>
        </p>
      </div>
    </div>
  );
}
