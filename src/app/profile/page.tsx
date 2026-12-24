'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Globe,
  CircleDollarSign,
  Store,
  Users,
  ShieldCheck,
  FileText,
  HelpCircle,
  LogOut,
  Trash2,
  ChevronRight,
  Check,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppContext } from '@/contexts/AppContext';
import { useAppFamily } from '@/contexts/FamilyContext';
import { getStoreInfo, STORES } from '@/lib/stores';
import TopBar from '@/components/mobile/TopBar';
import LoadingAnimation from '@/components/LoadingAnimation';
import { useToast } from '@/hooks/use-toast';
import { useAndroidBackHandler } from '@/components/mobile/CapacitorBridge';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading: authLoading, signOut, getAccessToken } = useAuth();
  const {
    language,
    setLanguage,
    currency,
    setCurrency,
    theme,
    themePreference,
    setThemePreference,
    defaultStore,
    setDefaultStore,
    priceDropAlerts,
    setPriceDropAlerts,
    groceryListCount,
    formatCompactPrice,
    t,
  } = useAppContext();
  const { currentFamily, sharedLists } = useAppFamily();
  const { toast } = useToast();

  const [monthlySpend, setMonthlySpend] = useState(0);
  const [showStorePicker, setShowStorePicker] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useAndroidBackHandler(showStorePicker, () => setShowStorePicker(false));
  useAndroidBackHandler(showDeleteSheet, () => setShowDeleteSheet(false));

  const userId = user?.id;

  useEffect(() => {
    if (!authLoading && !userId) {
      router.replace('/login');
    }
  }, [userId, authLoading, router]);

  useEffect(() => {
    let active = true;
    const loadSpend = async () => {
      if (!userId) return;
      try {
        const token = await getAccessToken();
        if (!token || !active) return;
        const res = await fetch('/api/grocery-list', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        const total = (json.data || []).reduce(
          (sum: number, item: any) => sum + (Number(item.price) || 0),
          0
        );
        if (active) setMonthlySpend(total);
      } catch {
        // ignore
      }
    };
    loadSpend();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (authLoading || !user) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
        <LoadingAnimation text={t('Loading profile…', 'Cargando perfil…')} />
      </div>
    );
  }

  const displayName =
    (user.user_metadata?.name as string) || user.email?.split('@')[0] || 'Shopper';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString(language === 'es' ? 'es-CR' : 'en-US', {
        month: 'short',
        year: 'numeric',
      })
    : '';
  const defaultStoreInfo = getStoreInfo(defaultStore);
  const listsCount = (groceryListCount > 0 ? 1 : 0) + sharedLists.length;
  const estSaved = monthlySpend > 0 ? Math.round(monthlySpend * 0.14) : 0;

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Unauthorized');

      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete account');

      await signOut();
      toast({
        title: t('Account deleted', 'Cuenta eliminada'),
        description: t(
          'Your account and personal lists have been removed.',
          'Tu cuenta y listas personales fueron eliminadas.'
        ),
      });
      router.replace('/');
    } catch (err: any) {
      toast({
        title: t('Deletion error', 'Error al eliminar'),
        description: err?.message || t('Please try again.', 'Intenta de nuevo.'),
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('Profile', 'Perfil')}
        showBack={false}
        right={
          <Link href="/notifications" className="sa-icon-btn" aria-label={t('Notifications', 'Notificaciones')}>
            <Bell size={20} />
          </Link>
        }
      />

      <div className="px-4 flex-1 pb-6">
        {/* User Profile Card */}
        <div className="bg-[var(--surface)] rounded-[20px] p-4 flex items-center gap-3.5 mb-3">
          <span className="w-14 h-14 rounded-full bg-[var(--brand-green)] text-white grid place-items-center text-[18px] font-bold flex-none">
            {initials}
          </span>
          <div className="flex-1 min-w-0">
            <b className="text-[17px] font-bold text-[var(--ink)] block truncate">{displayName}</b>
            <p className="t-meta truncate">{user.email}</p>
            {memberSince && (
              <p className="t-meta">
                {t('Member since', 'Miembro desde')} {memberSince}
              </p>
            )}
          </div>
        </div>

        {/* 3 Stats */}
        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <div className="bg-[var(--surface)] rounded-[20px] py-3 px-1.5 text-center">
            <b className="num text-[17px] font-bold text-[var(--ink)] block">{listsCount}</b>
            <div className="t-meta">{t('Lists', 'Listas')}</div>
          </div>
          <div className="bg-[var(--surface)] rounded-[20px] py-3 px-1.5 text-center">
            <b className="num text-[17px] font-bold text-[var(--ink)] block">
              {formatCompactPrice(monthlySpend)}
            </b>
            <div className="t-meta">{t('This month', 'Este mes')}</div>
          </div>
          <div className="bg-[var(--surface)] rounded-[20px] py-3 px-1.5 text-center">
            <b className="num text-[17px] font-bold text-[var(--brand-green)] block">
              {formatCompactPrice(estSaved)}
            </b>
            <div className="t-meta">{t('Saved', 'Ahorrado')}</div>
          </div>
        </div>

        {/* PREFERENCES */}
        <div className="t-meta font-bold mb-2">{t('PREFERENCES', 'PREFERENCIAS')}</div>
        <div className="sa-group mb-4">
          <div className="sa-srow">
            <span className="lead">
              <Globe size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">{t('Language', 'Idioma')}</span>
            <div className="sa-seg sm">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={language === 'en' ? 'on' : ''}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('es')}
                className={language === 'es' ? 'on' : ''}
              >
                ES
              </button>
            </div>
          </div>

          <div className="sa-srow">
            <span className="lead">
              <CircleDollarSign size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">{t('Currency', 'Moneda')}</span>
            <div className="sa-seg sm">
              <button
                type="button"
                onClick={() => setCurrency('CRC')}
                className={currency === 'CRC' ? 'on' : ''}
              >
                ₡ CRC
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={currency === 'USD' ? 'on' : ''}
              >
                $ USD
              </button>
            </div>
          </div>

          <div className="sa-srow">
            <span className="lead">
              {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
            </span>
            <span className="flex-1 text-[var(--ink)]">{t('Appearance', 'Apariencia')}</span>
            <div className="sa-seg sm">
              <button
                type="button"
                onClick={() => setThemePreference('light')}
                className={themePreference === 'light' ? 'on' : ''}
              >
                {t('Light', 'Claro')}
              </button>
              <button
                type="button"
                onClick={() => setThemePreference('dark')}
                className={themePreference === 'dark' ? 'on' : ''}
              >
                {t('Dark', 'Oscuro')}
              </button>
              <button
                type="button"
                onClick={() => setThemePreference('system')}
                className={themePreference === 'system' ? 'on' : ''}
              >
                {t('Auto', 'Auto')}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowStorePicker(true)}
            className="sa-srow"
          >
            <span className="lead">
              <Store size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Default store', 'Tienda principal')}
            </span>
            <span className="text-[13px] text-[var(--ink-muted)] inline-flex items-center gap-1">
              {defaultStoreInfo.name}
              <ChevronRight size={16} />
            </span>
          </button>

          <div className="sa-srow">
            <span className="lead">
              <Bell size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Price-drop alerts', 'Alertas de precio')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={priceDropAlerts}
              aria-label={t('Price-drop alerts', 'Alertas de precio')}
              onClick={() => setPriceDropAlerts(!priceDropAlerts)}
              className={`sa-tgl ${priceDropAlerts ? 'on' : ''}`}
            />
          </div>
        </div>

        {/* ACCOUNT */}
        <div className="t-meta font-bold mb-2">{t('ACCOUNT', 'CUENTA')}</div>
        <div className="sa-group">
          <Link href="/family" className="sa-srow">
            <span className="lead">
              <Users size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Family sharing', 'Compartir en familia')}
            </span>
            <span className="text-[13px] text-[var(--ink-muted)] inline-flex items-center gap-1">
              {currentFamily?.name || t('Set up', 'Configurar')}
              <ChevronRight size={16} />
            </span>
          </Link>

          <Link href="/privacy" className="sa-srow">
            <span className="lead">
              <ShieldCheck size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Privacy Policy', 'Política de Privacidad')}
            </span>
            <ChevronRight size={16} className="text-[var(--ink-muted)]" />
          </Link>

          <Link href="/terms" className="sa-srow">
            <span className="lead">
              <FileText size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Terms of Service', 'Términos de Servicio')}
            </span>
            <ChevronRight size={16} className="text-[var(--ink-muted)]" />
          </Link>

          <Link href="/stores" className="sa-srow">
            <span className="lead">
              <HelpCircle size={18} />
            </span>
            <span className="flex-1 text-[var(--ink)]">
              {t('Supported supermarkets', 'Supermercados')}
            </span>
            <ChevronRight size={16} className="text-[var(--ink-muted)]" />
          </Link>

          <button
            type="button"
            onClick={() => setShowDeleteSheet(true)}
            className="sa-srow text-[var(--discount)]"
          >
            <span className="lead !bg-[var(--coral)] !text-[var(--discount)]">
              <Trash2 size={18} />
            </span>
            <span className="flex-1">{t('Delete my account', 'Eliminar mi cuenta')}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="sa-srow text-[var(--discount)]"
          >
            <span className="lead !bg-[var(--coral)] !text-[var(--discount)]">
              <LogOut size={18} />
            </span>
            <span className="flex-1">{t('Log out', 'Cerrar sesión')}</span>
          </button>
        </div>
      </div>

      {/* Default Store Sheet */}
      {showStorePicker && (
        <>
          <div className="sa-scrim" onClick={() => setShowStorePicker(false)} />
          <div className="sa-sheet">
            <div className="sa-grab" />
            <h2 className="t-section text-[19px] mb-3">
              {t('Choose default store', 'Elegir tienda principal')}
            </h2>
            <div className="sa-group">
              {STORES.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => {
                    setDefaultStore(store.id);
                    setShowStorePicker(false);
                  }}
                  className="sa-srow justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`sa-mono xs ${store.monoClass}`}>{store.shortCode}</span>
                    <span>{store.name}</span>
                  </span>
                  {defaultStore === store.id && (
                    <Check size={18} className="text-[var(--brand-green)]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Delete Account Confirmation Sheet (Google Play Compliance) */}
      {showDeleteSheet && (
        <>
          <div className="sa-scrim" onClick={() => setShowDeleteSheet(false)} />
          <div className="sa-sheet">
            <div className="sa-grab" />
            <h2 className="t-section text-[19px] text-[var(--discount)]">
              {t('Delete your account?', '¿Eliminar tu cuenta?')}
            </h2>
            <p className="t-body mt-1.5 mb-4">
              {t(
                'This permanently removes your Shop Assist profile, personal grocery list, and family memberships. Type DELETE to confirm.',
                'Esto elimina permanentemente tu perfil, lista de compras y membresías familiares. Escribe DELETE para confirmar.'
              )}
            </p>
            <div className="sa-input-wrap mb-4">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteSheet(false)}
                className="sa-btn sa-btn-ghost flex-1"
              >
                {t('Cancel', 'Cancelar')}
              </button>
              <button
                type="button"
                disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDeleteAccount}
                className="sa-btn sa-btn-danger flex-[1.4]"
              >
                {deleting
                  ? t('Deleting…', 'Eliminando…')
                  : t('Delete permanently', 'Eliminar definitivamente')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
