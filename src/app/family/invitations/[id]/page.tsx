'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, CheckCircle, XCircle, AlertTriangle, Users, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function InvitationPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: authLoading, getAccessToken, signOut } = useAuth();
  const { t } = useAppContext();
  const invitationId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<
    'pending' | 'accepted' | 'rejected' | 'expired' | 'not-found' | 'already-member'
  >('pending');

  useEffect(() => {
    if (authLoading) return;

    async function fetchInvitation() {
      try {
        setLoading(true);
        setError(null);

        if (!user) {
          localStorage.setItem('pendingInvitation', invitationId);
          router.replace(`/login?redirect=${encodeURIComponent(`/family/invitations/${invitationId}`)}`);
          return;
        }

        const token = await getAccessToken();
        if (!token) {
          localStorage.setItem('pendingInvitation', invitationId);
          router.replace(`/login?redirect=${encodeURIComponent(`/family/invitations/${invitationId}`)}`);
          return;
        }

        const response = await fetch(`/api/family/invitations/${invitationId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          if (response.status === 404) {
            setStatus('not-found');
          } else if (response.status === 410) {
            setStatus('expired');
          } else {
            setError(errorData.error || 'Failed to load invitation');
          }
          return;
        }

        const invitationData = await response.json();
        setInvitation(invitationData);
        if (invitationData.alreadyMember) {
          setStatus('already-member');
        } else {
          setStatus(invitationData.status || 'pending');
        }
        localStorage.removeItem('pendingInvitation');
        localStorage.removeItem('pendingInvitationAction');
      } catch (err) {
        console.error('Error fetching invitation:', err);
        setError('Failed to fetch invitation details');
      } finally {
        setLoading(false);
      }
    }

    fetchInvitation();
  }, [authLoading, user, invitationId, getAccessToken, router]);

  const handleSwitchAccount = async () => {
    localStorage.setItem('pendingInvitation', invitationId);
    await signOut();
    router.replace(`/login?redirect=${encodeURIComponent(`/family/invitations/${invitationId}`)}`);
  };

  const handleRespond = async (action: 'accept' | 'reject') => {
    try {
      setProcessing(true);
      setError(null);

      const token = await getAccessToken();
      if (!token) {
        localStorage.setItem('pendingInvitation', invitationId);
        localStorage.setItem('pendingInvitationAction', action);
        router.push(`/login?redirect=${encodeURIComponent(`/family/invitations/${invitationId}`)}`);
        return;
      }

      const response = await fetch(`/api/family/invitations/${invitationId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to ${action} invitation`);
      }

      setStatus(action === 'accept' ? 'accepted' : 'rejected');

      if (action === 'accept') {
        setTimeout(() => {
          router.replace('/family');
        }, 1200);
      }
    } catch (err: any) {
      console.error(`Error trying to ${action} invitation:`, err);
      setError(err.message || `Failed to ${action} invitation`);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar title={t('Family Invitation', 'Invitación Familiar')} />

      <div className="px-4 py-6 max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        {authLoading || loading ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-8 flex flex-col items-center text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-green)] mb-3" />
            <p className="t-body">{t('Loading invitation…', 'Cargando invitación…')}</p>
          </div>
        ) : status === 'not-found' ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <AlertTriangle className="h-10 w-10 text-[var(--discount)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t('Invitation not found', 'Invitación no encontrada')}
            </h1>
            <p className="t-body">
              {t(
                'This invitation may have been cancelled or already used.',
                'Esta invitación pudo haber sido cancelada o ya utilizada.'
              )}
            </p>
            <Link href="/family" className="sa-btn sa-btn-primary mt-2">
              {t('Go to Family', 'Ir a Familia')}
            </Link>
          </div>
        ) : status === 'expired' ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <AlertTriangle className="h-10 w-10 text-[var(--discount)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t('Invitation expired', 'Invitación expirada')}
            </h1>
            <p className="t-body">
              {t(
                'Ask the family admin to send a fresh invitation.',
                'Pide al administrador familiar que envíe una nueva invitación.'
              )}
            </p>
            <Link href="/family" className="sa-btn sa-btn-primary mt-2">
              {t('Go to Family', 'Ir a Familia')}
            </Link>
          </div>
        ) : status === 'already-member' ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <CheckCircle className="h-11 w-11 text-[var(--brand-green)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t("You're already in this family!", '¡Ya eres parte de esta familia!')}
            </h1>
            <p className="t-body">
              {t(
                `Signed in as ${user?.email || 'your account'}. You already have access to ${
                  invitation?.familyName || 'this family group'
                }.`,
                `Sesión iniciada como ${user?.email || 'tu cuenta'}. Ya tienes acceso a ${
                  invitation?.familyName || 'este grupo familiar'
                }.`
              )}
            </p>
            <Link href="/family" className="sa-btn sa-btn-primary mt-2">
              {t('Open Family Group', 'Abrir Grupo Familiar')}
            </Link>
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="sa-btn sa-btn-ghost w-full"
            >
              <LogOut size={16} />
              <span>{t('Switch account', 'Cambiar de cuenta')}</span>
            </button>
          </div>
        ) : error ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <AlertTriangle className="h-10 w-10 text-[var(--discount)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t('Unable to open invitation', 'No se pudo abrir')}
            </h1>
            <p className="t-body">{error}</p>
            {user?.email && (
              <p className="text-[12px] text-[var(--ink-muted)]">
                {t('Signed in as:', 'Sesión iniciada como:')} <strong>{user.email}</strong>
              </p>
            )}
            <Link href="/family" className="sa-btn sa-btn-primary mt-2">
              {t('Go to Family', 'Ir a Familia')}
            </Link>
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="sa-btn sa-btn-ghost w-full"
            >
              <LogOut size={16} />
              <span>{t('Sign in with a different account', 'Iniciar con otra cuenta')}</span>
            </button>
          </div>
        ) : status === 'accepted' ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <CheckCircle className="h-11 w-11 text-[var(--brand-green)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t('Welcome to the family group!', '¡Bienvenido al grupo familiar!')}
            </h1>
            <p className="t-body">
              {t('Taking you to your shared grocery lists…', 'Llevándote a tus listas compartidas…')}
            </p>
          </div>
        ) : status === 'rejected' ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center space-y-3">
            <XCircle className="h-10 w-10 text-[var(--ink-muted)] mx-auto" />
            <h1 className="t-title text-[19px]">
              {t('Invitation declined', 'Invitación rechazada')}
            </h1>
            <Link href="/family" className="sa-btn sa-btn-ghost mt-2">
              {t('Back to Family', 'Volver a Familia')}
            </Link>
          </div>
        ) : (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 space-y-5">
            <div className="w-12 h-12 rounded-[14px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center">
              <Users size={24} />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--brand-green)]">
                {t('FAMILY INVITATION', 'INVITACIÓN FAMILIAR')}
              </div>
              <h1 className="t-title text-[22px] mt-1">
                {invitation?.familyName || t('Family Group', 'Grupo Familiar')}
              </h1>
              <p className="t-body mt-1">
                {t('Invited by', 'Invitado por')}{' '}
                <strong className="text-[var(--ink)]">{invitation?.inviterName}</strong>
              </p>
            </div>

            <div className="rounded-[14px] bg-[var(--canvas)] p-3.5 space-y-2 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-muted)]">{t('Joining as', 'Uniéndote como')}</span>
                <b className="text-[var(--ink)] truncate">{user?.email}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-muted)]">{t('Role', 'Rol')}</span>
                <b className="text-[var(--ink)] capitalize">{invitation?.role}</b>
              </div>
              {invitation?.expiresAt && (
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">{t('Expires', 'Expira')}</span>
                  <b className="text-[var(--ink)]">
                    {new Date(invitation.expiresAt).toLocaleDateString()}
                  </b>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => handleRespond('reject')}
                className="sa-btn sa-btn-ghost flex-1"
              >
                {t('Decline', 'Rechazar')}
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={() => handleRespond('accept')}
                className="sa-btn sa-btn-primary flex-[1.5]"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                <span>{t('Accept & join', 'Aceptar y unirse')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSwitchAccount}
              className="w-full py-1.5 text-center text-[13px] font-semibold text-[var(--ink-muted)]"
            >
              {t('Wrong account? Switch account', '¿Otra cuenta? Cambiar cuenta')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
