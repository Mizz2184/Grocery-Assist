'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Mail,
  Plus,
  ListChecks,
  ChevronRight,
  Users,
  Eye,
  Share2,
  Copy,
  Check,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useAppFamily } from '@/contexts/FamilyContext';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { FamilyInvitation, FamilyRole } from '@/types/family';
import TopBar from '@/components/mobile/TopBar';
import LoadingAnimation from '@/components/LoadingAnimation';
import { useToast } from '@/hooks/use-toast';

type FamilyTab = 'members' | 'lists' | 'invites';

function initialsFrom(nameOrEmail?: string | null) {
  const s = (nameOrEmail || 'SA').trim();
  const parts = s.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

export default function FamilyPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useAppContext();
  const { toast } = useToast();
  const {
    loading,
    familyGroups,
    currentFamily,
    members,
    invitations,
    receivedInvitations,
    sharedLists,
    setFamily,
    createFamilyGroup,
    createInvitation,
    cancelInvitation,
    respondToInvitation,
    resendInvitation,
    createSharedList,
  } = useAppFamily();

  const [activeTab, setActiveTab] = useState<FamilyTab>('members');
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyRole>(FamilyRole.EDITOR);
  const [submitting, setSubmitting] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newListName, setNewListName] = useState('');
  const [createdInvite, setCreatedInvite] = useState<FamilyInvitation | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!currentFamily && familyGroups.length > 0) {
      setFamily(familyGroups[0].id);
    }
  }, [currentFamily, familyGroups, setFamily]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setSubmitting(true);
    try {
      const group = await createFamilyGroup(newGroupName.trim());
      if (group) {
        await setFamily(group.id);
        setNewGroupName('');
        toast({ title: t('Family group created', 'Grupo familiar creado') });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getInviteUrl = (inv: FamilyInvitation) => {
    if (inv.invitationLink) return inv.invitationLink;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://shop-assist.vercel.app';
    return `${origin}/family/invitations/${inv.id}`;
  };

  const buildMailtoHref = (inv: FamilyInvitation, familyName: string) => {
    const link = getInviteUrl(inv);
    const subject = encodeURIComponent(`Join "${familyName}" on Shop Assist`);
    const body = encodeURIComponent(
      `Hi!\n\nI invited you to join our "${familyName}" family group on Shop Assist so we can share grocery lists together.\n\nTap this link to accept:\n${link}\n`
    );
    return `mailto:${encodeURIComponent(inv.email)}?subject=${subject}&body=${body}`;
  };

  const handleCopyInviteLink = async (inv: FamilyInvitation) => {
    const link = getInviteUrl(inv);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId((prev) => (prev === inv.id ? null : prev)), 2000);
      toast({
        title: t('Invite link copied', 'Enlace copiado'),
        description: t('Share it via WhatsApp, SMS, or email.', 'Compártelo por WhatsApp, SMS o correo.'),
      });
    } catch {
      toast({
        title: t('Copy link', 'Copiar enlace'),
        description: link,
      });
    }
  };

  const handleShareInvite = async (inv: FamilyInvitation) => {
    const link = getInviteUrl(inv);
    const familyName = inv.familyName || currentFamily?.name || 'Shop Assist';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t(`Join ${familyName} on Shop Assist`, `Únete a ${familyName} en Shop Assist`),
          text: t(
            `You're invited to join "${familyName}" on Shop Assist!`,
            `¡Te invitaron a unirte a "${familyName}" en Shop Assist!`
          ),
          url: link,
        });
        return;
      } catch {
        // User dismissed share sheet or share unavailable; fall back to copy
      }
    }
    await handleCopyInviteLink(inv);
  };

  const handleResendInvite = async (inv: FamilyInvitation) => {
    setResendingId(inv.id);
    try {
      const res = await resendInvitation(inv.id);
      if (res?.emailSent) {
        toast({
          title: t('Email resent', 'Correo reenviado'),
          description: inv.email,
        });
      } else if (res) {
        toast({
          title: t('Email delivery unavailable', 'Envío de correo no disponible'),
          description: t(
            'Share or copy the invite link directly, or open your email app.',
            'Comparte o copia el enlace directamente, o usa tu app de correo.'
          ),
        });
      }
    } finally {
      setResendingId(null);
    }
  };

  const handleRespondIncoming = async (invitationId: string, action: 'accept' | 'reject') => {
    setRespondingId(invitationId);
    try {
      const ok = await respondToInvitation(invitationId, action);
      if (ok) {
        toast({
          title:
            action === 'accept'
              ? t('Joined family group!', '¡Te uniste al grupo familiar!')
              : t('Invitation declined', 'Invitación rechazada'),
        });
      }
    } finally {
      setRespondingId(null);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFamily || !inviteEmail.trim()) return;
    setSubmitting(true);
    setInviteError(null);
    try {
      const res = await createInvitation(currentFamily.id, inviteEmail.trim(), inviteRole);
      if (res) {
        setInviteEmail('');
        setCreatedInvite(res);
        if (res.emailSent) {
          toast({
            title: t('Invitation email sent', 'Correo de invitación enviado'),
            description: res.email,
          });
        } else {
          toast({
            title: t('Invitation created', 'Invitación creada'),
            description:
              res.emailError ||
              t(
                'Share the invite link below or tap Email app to send.',
                'Comparte el enlace abajo o toca App de correo para enviar.'
              ),
          });
        }
      } else {
        setInviteError(
          t(
            'Could not create the invitation. Check the email address and make sure you are the family admin.',
            'No se pudo crear la invitación. Verifica el correo y que seas administrador del grupo.'
          )
        );
      }
    } catch (err: any) {
      setInviteError(
        err?.message || t('Could not send invitation', 'No se pudo enviar la invitación')
      );
      toast({
        title: t('Could not send invitation', 'No se pudo enviar la invitación'),
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFamily || !newListName.trim()) return;
    setSubmitting(true);
    try {
      const res = await createSharedList(currentFamily.id, newListName.trim());
      if (res) {
        setNewListName('');
        toast({ title: t('Shared list created', 'Lista compartida creada') });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
        <LoadingAnimation text={t('Loading family…', 'Cargando familia…')} />
      </div>
    );
  }

  const pendingInvites = invitations.filter((inv) => inv.status === 'pending');

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('Family', 'Familia')}
        right={
          <Link href="/notifications" className="sa-icon-btn" aria-label={t('Notifications', 'Notificaciones')}>
            <Bell size={20} />
          </Link>
        }
      />

      <div className="px-4 flex-1">
        {/* Incoming Family Invitations Banner (works even without email delivery) */}
        {receivedInvitations.length > 0 && (
          <div className="mb-3.5 space-y-2.5">
            {receivedInvitations.map((inv) => (
              <div
                key={inv.id}
                className="rounded-[18px] p-4 bg-[var(--mint)] border border-[var(--brand-green)]/25"
              >
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-[12px] bg-[var(--brand-green)] text-white grid place-items-center flex-none">
                    <Mail size={18} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--brand-green)]">
                      {t('Family Invitation', 'Invitación Familiar')}
                    </div>
                    <b className="text-[15px] text-[var(--ink)] block truncate">
                      {inv.familyName || t('Family Group', 'Grupo Familiar')}
                    </b>
                    <span className="t-meta">
                      {t('Role:', 'Rol:')} <span className="capitalize">{inv.role}</span>
                    </span>
                  </div>
                </div>
                <div className="flex gap-2.5 mt-3">
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => handleRespondIncoming(inv.id, 'reject')}
                    className="sa-btn sa-btn-ghost sa-btn-sm flex-1"
                  >
                    {t('Decline', 'Rechazar')}
                  </button>
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => handleRespondIncoming(inv.id, 'accept')}
                    className="sa-btn sa-btn-primary sa-btn-sm flex-[1.4]"
                  >
                    {respondingId === inv.id
                      ? t('Joining…', 'Uniéndose…')
                      : t('Accept & join', 'Aceptar y unirse')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {!currentFamily ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-5 mt-2">
            <div className="w-12 h-12 rounded-[14px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center mb-3">
              <Users size={22} />
            </div>
            <h2 className="t-title text-[20px]">
              {t('Create your family group', 'Crea tu grupo familiar')}
            </h2>
            <p className="t-body mt-1 mb-4">
              {t(
                'Share grocery lists and see real-time updates with your household.',
                'Comparte listas de compras en tiempo real con tu familia.'
              )}
            </p>
            <form onSubmit={handleCreateGroup} className="space-y-3">
              <div className="sa-input-wrap">
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder={t('e.g. Payne Family', 'ej. Familia Pérez')}
                />
              </div>
              <button type="submit" disabled={submitting} className="sa-btn sa-btn-primary">
                {submitting ? t('Creating…', 'Creando…') : t('Create family group', 'Crear grupo')}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Green Family Hero Card (Screen 13) */}
            <div className="rounded-[20px] p-4 mb-3.5 bg-[var(--brand-green)] text-white">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                    {t('FAMILY GROUP', 'GRUPO FAMILIAR')}
                  </div>
                  <b className="text-[20px] font-bold block truncate">{currentFamily.name}</b>
                </div>
                <div className="flex">
                  {(members.length > 0 ? members.slice(0, 3) : [{ id: 'me', email: user?.email }]).map(
                    (m: any, idx) => (
                      <span
                        key={m.id || idx}
                        className={`w-9 h-9 rounded-full grid place-items-center text-[12px] font-bold border-[3px] border-[var(--brand-green)] ${
                          idx > 0 ? '-ml-2.5' : ''
                        } ${
                          idx === 0
                            ? 'bg-[var(--mint)] text-[var(--brand-green)]'
                            : idx === 1
                            ? 'bg-[var(--action-ink)] text-white'
                            : 'bg-[var(--badge-blue)] text-white'
                        }`}
                      >
                        {initialsFrom(m.profile?.name || m.email)}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 mt-3.5 text-[13px]">
                <span>
                  <b className="num text-[18px]">{members.length}</b> {t('members', 'miembros')}
                </span>
                <span>
                  <b className="num text-[18px]">{sharedLists.length}</b>{' '}
                  {t('shared lists', 'listas')}
                </span>
                <span>
                  <b className="num text-[18px]">{pendingInvites.length}</b>{' '}
                  {t('pending', 'pendientes')}
                </span>
              </div>
            </div>

            {/* Group Selector if user belongs to multiple */}
            {familyGroups.length > 1 && (
              <div className="flex gap-2 overflow-x-auto scrollbar-none mb-3">
                {familyGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setFamily(g.id)}
                    className={`sa-chip ${currentFamily.id === g.id ? 'on' : ''}`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}

            {/* Tabs */}
            <div className="sa-seg mb-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className={activeTab === 'members' ? 'on' : ''}
              >
                {t('Members', 'Miembros')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lists')}
                className={activeTab === 'lists' ? 'on' : ''}
              >
                {t('Shared lists', 'Listas')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invites')}
                className={activeTab === 'invites' ? 'on' : ''}
              >
                {t('Invites', 'Invitaciones')}
              </button>
            </div>

            {/* Members Tab */}
            {activeTab === 'members' && (
              <>
                <div className="sa-group mb-4">
                  {members.map((m, idx) => {
                    const name = m.profile?.name || m.email || t('Member', 'Miembro');
                    const isOwner = m.role === FamilyRole.ADMIN;
                    const isEditor = m.role === FamilyRole.EDITOR;
                    return (
                      <div key={m.id} className="sa-srow">
                        <span
                          className={`w-10 h-10 rounded-full grid place-items-center text-[14px] font-bold text-white flex-none ${
                            idx % 3 === 0
                              ? 'bg-[var(--brand-green)]'
                              : idx % 3 === 1
                              ? 'bg-[var(--action-ink)]'
                              : 'bg-[var(--badge-blue)]'
                          }`}
                        >
                          {initialsFrom(name)}
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="text-[14px] block text-[var(--ink)] truncate">{name}</b>
                          <span className="t-meta">
                            {isOwner
                              ? t('Owner', 'Propietario')
                              : isEditor
                              ? t('Can create and edit lists', 'Puede editar listas')
                              : t('Can only view lists', 'Solo lectura')}
                          </span>
                        </div>
                        <span
                          className={`sa-badge ${
                            isOwner
                              ? 'sa-badge-low'
                              : isEditor
                              ? 'sa-badge-stock'
                              : 'sa-badge-neutral'
                          }`}
                        >
                          {isOwner
                            ? t('Owner', 'Dueño')
                            : isEditor
                            ? t('Editor', 'Editor')
                            : t('Viewer', 'Lector')}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {pendingInvites.length > 0 && (
                  <>
                    <div className="text-[15px] font-bold text-[var(--ink)] mb-2.5">
                      {t('Pending invitation', 'Invitaciones pendientes')}
                    </div>
                    <div className="sa-group mb-4">
                      {pendingInvites.map((inv) => (
                        <div key={inv.id} className="sa-srow gap-2">
                          <span className="lead">
                            <Mail size={18} />
                          </span>
                          <div className="flex-1 min-w-0">
                            <b className="text-[14px] block text-[var(--ink)] truncate">
                              {inv.email}
                            </b>
                            <span className="t-meta capitalize">{inv.role}</span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-none">
                            <button
                              type="button"
                              onClick={() => handleShareInvite(inv)}
                              className="w-8 h-8 rounded-full bg-[var(--canvas)] grid place-items-center text-[var(--brand-green)]"
                              aria-label={t('Share invite link', 'Compartir enlace')}
                              title={t('Share invite link', 'Compartir enlace')}
                            >
                              {copiedId === inv.id ? <Check size={15} /> : <Share2 size={15} />}
                            </button>
                            <button
                              type="button"
                              disabled={resendingId === inv.id}
                              onClick={() => handleResendInvite(inv)}
                              className="w-8 h-8 rounded-full bg-[var(--canvas)] grid place-items-center text-[var(--ink-muted)]"
                              aria-label={t('Resend email', 'Reenviar correo')}
                              title={t('Resend email', 'Reenviar correo')}
                            >
                              <RefreshCw
                                size={14}
                                className={resendingId === inv.id ? 'animate-spin' : ''}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => cancelInvitation(inv.id)}
                              className="text-[12px] font-semibold text-[var(--discount)] pl-1"
                            >
                              {t('Cancel', 'Cancelar')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {/* Shared Lists Tab */}
            {activeTab === 'lists' && (
              <div className="space-y-3 mb-4">
                <form onSubmit={handleCreateList} className="flex gap-2">
                  <div className="sa-input-wrap flex-1 h-12">
                    <input
                      type="text"
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder={t('New shared list name…', 'Nombre de lista compartida…')}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !newListName.trim()}
                    className="sa-btn sa-btn-primary sa-btn-sm h-12 px-5"
                  >
                    {t('Create', 'Crear')}
                  </button>
                </form>

                <div className="sa-group">
                  {sharedLists.length === 0 ? (
                    <div className="p-5 text-center t-body">
                      {t('No shared lists yet.', 'Aún no hay listas compartidas.')}
                    </div>
                  ) : (
                    sharedLists.map((list) => (
                      <Link
                        key={list.id}
                        href={`/shared-list/${list.id}`}
                        className="sa-srow justify-between"
                      >
                        <span className="lead">
                          <ListChecks size={18} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="text-[14px] block text-[var(--ink)] truncate">
                            {list.name}
                          </b>
                          <span className="t-meta">{currentFamily.name}</span>
                        </div>
                        <ChevronRight size={18} className="text-[var(--ink-muted)]" />
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Invites Tab */}
            {activeTab === 'invites' && (
              <div className="sa-group mb-4">
                {pendingInvites.length === 0 ? (
                  <div className="p-5 text-center t-body">
                    {t('No pending invitations.', 'No hay invitaciones pendientes.')}
                  </div>
                ) : (
                  pendingInvites.map((inv) => (
                    <div key={inv.id} className="p-3.5 border-b last:border-b-0 border-[var(--border)]">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-[11px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
                          <Mail size={17} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="text-[14px] block text-[var(--ink)] truncate">{inv.email}</b>
                          <span className="t-meta capitalize">{inv.role}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => cancelInvitation(inv.id)}
                          className="text-[12px] font-semibold text-[var(--discount)]"
                        >
                          {t('Cancel', 'Cancelar')}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-2.5 pl-12">
                        <button
                          type="button"
                          onClick={() => handleShareInvite(inv)}
                          className="sa-chip text-[12px] py-1 px-2.5 gap-1"
                        >
                          <Share2 size={13} />
                          <span>{t('Share link', 'Compartir')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyInviteLink(inv)}
                          className="sa-chip text-[12px] py-1 px-2.5 gap-1"
                        >
                          {copiedId === inv.id ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedId === inv.id ? t('Copied', 'Copiado') : t('Copy', 'Copiar')}</span>
                        </button>
                        <a
                          href={buildMailtoHref(inv, currentFamily.name)}
                          className="sa-chip text-[12px] py-1 px-2.5 gap-1"
                        >
                          <Send size={13} />
                          <span>{t('Email app', 'Correo')}</span>
                        </a>
                        <button
                          type="button"
                          disabled={resendingId === inv.id}
                          onClick={() => handleResendInvite(inv)}
                          className="sa-chip text-[12px] py-1 px-2.5 gap-1"
                        >
                          <RefreshCw
                            size={12}
                            className={resendingId === inv.id ? 'animate-spin' : ''}
                          />
                          <span>{t('Resend', 'Reenviar')}</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCreatedInvite(null);
                setShowInviteSheet(true);
              }}
              className="sa-btn sa-btn-primary mt-2 mb-4"
            >
              <Plus size={20} strokeWidth={2.4} />
              <span>{t('Invite member', 'Invitar miembro')}</span>
            </button>
          </>
        )}
      </div>

      {/* Screen 14: Invite Member Bottom Sheet */}
      {showInviteSheet && currentFamily && (
        <>
          <div
            className="sa-scrim"
            onClick={() => {
              setShowInviteSheet(false);
              setCreatedInvite(null);
            }}
          />
          <div className="sa-sheet">
            <div className="sa-grab" />

            {createdInvite ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-[14px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
                    <Check size={22} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="t-section text-[18px]">
                      {createdInvite.emailSent
                        ? t('Invitation email sent!', '¡Correo de invitación enviado!')
                        : t('Invitation ready to share', 'Invitación lista para compartir')}
                    </h2>
                    <p className="t-body mt-1 text-[13px]">
                      {createdInvite.emailSent
                        ? t(
                            `We sent an invite email to ${createdInvite.email}. They can also accept directly in the Family tab or with the link below.`,
                            `Enviamos un correo a ${createdInvite.email}. También puede aceptar en la pestaña Familia o con el enlace abajo.`
                          )
                        : t(
                            `Invitation saved for ${createdInvite.email}. They will see it immediately inside their Family tab, or you can send the link via WhatsApp, SMS, or your email app right now.`,
                            `Invitación guardada para ${createdInvite.email}. La verá de inmediato en su pestaña Familia, o puedes enviarle el enlace por WhatsApp, SMS o correo ahora mismo.`
                          )}
                    </p>
                  </div>
                </div>

                <div className="rounded-[14px] bg-[var(--canvas)] p-3 text-[12px] text-[var(--ink-muted)] break-all font-mono">
                  {getInviteUrl(createdInvite)}
                </div>

                {!createdInvite.emailSent && createdInvite.emailError && (
                  <div className="rounded-[12px] bg-[var(--coral)] text-[var(--discount)] px-3.5 py-2.5 text-[12px] font-medium">
                    {t('Email note:', 'Nota de correo:')} {createdInvite.emailError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleShareInvite(createdInvite)}
                    className="sa-btn sa-btn-primary sa-btn-sm"
                  >
                    <Share2 size={16} />
                    <span>{t('Share link', 'Compartir')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyInviteLink(createdInvite)}
                    className="sa-btn sa-btn-ghost sa-btn-sm"
                  >
                    {copiedId === createdInvite.id ? <Check size={16} /> : <Copy size={16} />}
                    <span>
                      {copiedId === createdInvite.id
                        ? t('Copied!', '¡Copiado!')
                        : t('Copy link', 'Copiar enlace')}
                    </span>
                  </button>
                </div>

                <a
                  href={buildMailtoHref(createdInvite, currentFamily.name)}
                  className="sa-btn sa-btn-ghost w-full"
                >
                  <Send size={16} />
                  <span>{t('Send using my Email app', 'Enviar con mi app de correo')}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setShowInviteSheet(false);
                    setCreatedInvite(null);
                  }}
                  className="w-full py-2 text-center text-[14px] font-semibold text-[var(--ink-muted)]"
                >
                  {t('Done', 'Listo')}
                </button>
              </div>
            ) : (
              <>
                <h2 className="t-section text-[19px]">
                  {t('Invite a family member', 'Invitar a un familiar')}
                </h2>
                <p className="t-body mt-1.5 mb-4">
                  {t('They’ll get an email & in-app invite to join', 'Recibirá un correo e invitación en la app para unirse a')}{' '}
                  <b className="text-[var(--ink)]">{currentFamily.name}</b>{' '}
                  {t('and see your shared lists.', 'y ver tus listas compartidas.')}
                </p>

                <form onSubmit={handleSendInvite} className="space-y-4">
                  {inviteError && (
                    <div className="rounded-[12px] bg-[var(--coral)] text-[var(--discount)] px-3.5 py-2.5 text-[13px] font-medium">
                      {inviteError}
                    </div>
                  )}
                  <div>
                    <label className="block text-[13px] font-semibold text-[var(--ink)] mb-1.5">
                      {t('Email address', 'Correo electrónico')}
                    </label>
                    <div className="sa-input-wrap">
                      <Mail size={20} className="text-[var(--ink-muted)] flex-none" />
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="family@email.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-semibold text-[var(--ink)] mb-2">
                      {t('Permission', 'Permiso')}
                    </label>
                    <div className="sa-group">
                      <button
                        type="button"
                        onClick={() => setInviteRole(FamilyRole.EDITOR)}
                        className="sa-srow"
                      >
                        <span className="lead">
                          <ListChecks size={18} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="block text-[var(--ink)]">{t('Editor', 'Editor')}</b>
                          <span className="t-meta">
                            {t('Can create and edit grocery lists', 'Puede crear y editar listas')}
                          </span>
                        </div>
                        <span
                          className={`w-[22px] h-[22px] rounded-full ${
                            inviteRole === FamilyRole.EDITOR
                              ? 'border-[7px] border-[var(--brand-green)]'
                              : 'border-2 border-[var(--border)]'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setInviteRole(FamilyRole.VIEWER)}
                        className="sa-srow"
                      >
                        <span className="lead !bg-[var(--canvas)] !text-[var(--ink-muted)]">
                          <Eye size={18} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="block text-[var(--ink)]">{t('Viewer', 'Lector')}</b>
                          <span className="t-meta">
                            {t('Can only view grocery lists', 'Solo puede ver listas')}
                          </span>
                        </div>
                        <span
                          className={`w-[22px] h-[22px] rounded-full ${
                            inviteRole === FamilyRole.VIEWER
                              ? 'border-[7px] border-[var(--brand-green)]'
                              : 'border-2 border-[var(--border)]'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowInviteSheet(false)}
                      className="sa-btn sa-btn-ghost flex-1"
                    >
                      {t('Cancel', 'Cancelar')}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="sa-btn sa-btn-primary flex-[1.6]"
                    >
                      <Mail size={18} />
                      <span>
                        {submitting ? t('Sending…', 'Enviando…') : t('Send invitation', 'Enviar')}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
