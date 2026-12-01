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
} from 'lucide-react';
import { useAppFamily } from '@/contexts/FamilyContext';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { FamilyRole } from '@/types/family';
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
    sharedLists,
    setFamily,
    createFamilyGroup,
    createInvitation,
    cancelInvitation,
    createSharedList,
  } = useAppFamily();

  const [activeTab, setActiveTab] = useState<FamilyTab>('members');
  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyRole>(FamilyRole.EDITOR);
  const [submitting, setSubmitting] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newListName, setNewListName] = useState('');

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

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentFamily || !inviteEmail.trim()) return;
    setSubmitting(true);
    try {
      const res = await createInvitation(currentFamily.id, inviteEmail.trim(), inviteRole);
      if (res) {
        setInviteEmail('');
        setShowInviteSheet(false);
        toast({
          title: t('Invitation sent', 'Invitación enviada'),
          description: inviteEmail.trim(),
        });
      }
    } catch {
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
                        <div key={inv.id} className="sa-srow">
                          <span className="lead">
                            <Mail size={18} />
                          </span>
                          <div className="flex-1 min-w-0">
                            <b className="text-[14px] block text-[var(--ink)] truncate">
                              {inv.email}
                            </b>
                            <span className="t-meta capitalize">{inv.role}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => cancelInvitation(inv.id)}
                            className="text-[13px] font-semibold text-[var(--discount)]"
                          >
                            {t('Cancel', 'Cancelar')}
                          </button>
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
                    <div key={inv.id} className="sa-srow">
                      <span className="lead">
                        <Mail size={18} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <b className="text-[14px] block text-[var(--ink)] truncate">{inv.email}</b>
                        <span className="t-meta capitalize">{inv.role}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => cancelInvitation(inv.id)}
                        className="text-[13px] font-semibold text-[var(--discount)]"
                      >
                        {t('Cancel', 'Cancelar')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInviteSheet(true)}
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
          <div className="sa-scrim" onClick={() => setShowInviteSheet(false)} />
          <div className="sa-sheet">
            <div className="sa-grab" />
            <h2 className="t-section text-[19px]">
              {t('Invite a family member', 'Invitar a un familiar')}
            </h2>
            <p className="t-body mt-1.5 mb-4">
              {t('They’ll get an email to join', 'Recibirá un correo para unirse a')}{' '}
              <b className="text-[var(--ink)]">{currentFamily.name}</b>{' '}
              {t('and see your shared lists.', 'y ver tus listas compartidas.')}
            </p>

            <form onSubmit={handleSendInvite} className="space-y-4">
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
          </div>
        </>
      )}
    </div>
  );
}
