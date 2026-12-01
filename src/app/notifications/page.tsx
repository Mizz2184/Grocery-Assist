'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Tag, Users, Trash2 } from 'lucide-react';
import { useAppFamily } from '@/contexts/FamilyContext';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import TopBar from '@/components/mobile/TopBar';
import LoadingAnimation from '@/components/LoadingAnimation';

type FilterChip = 'all' | 'family' | 'price' | 'deals';

export default function NotificationsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useAppContext();
  const { notifications, loading, markNotificationsAsRead, deleteNotification } = useAppFamily();

  const [filter, setFilter] = useState<FilterChip>('all');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'family') {
      return notifications.filter((n) => !n.type.includes('price') && !n.type.includes('deal'));
    }
    if (filter === 'price') return notifications.filter((n) => n.type.includes('price'));
    return notifications.filter((n) => n.type.includes('deal'));
  }, [notifications, filter]);

  const { todayList, earlierList } = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today: typeof filtered = [];
    const earlier: typeof filtered = [];
    filtered.forEach((item) => {
      if (new Date(item.created_at) >= startOfToday) today.push(item);
      else earlier.push(item);
    });
    return { todayList: today, earlierList: earlier };
  }, [filtered]);

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length > 0) {
      await markNotificationsAsRead(unreadIds);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
        <LoadingAnimation text={t('Loading notifications…', 'Cargando notificaciones…')} />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('Notifications', 'Notificaciones')}
        right={
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="sa-icon-btn"
            aria-label={t('Mark all read', 'Marcar todo leído')}
          >
            <Check size={20} />
          </button>
        }
      />

      <div className="px-4 flex-1">
        <div className="flex gap-2 overflow-x-auto scrollbar-none mb-4">
          {(
            [
              { id: 'all', label: t('All', 'Todas') },
              { id: 'family', label: t('Family', 'Familia') },
              { id: 'price', label: t('Price alerts', 'Precios') },
              { id: 'deals', label: t('Deals', 'Ofertas') },
            ] as { id: FilterChip; label: string }[]
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`sa-chip ${filter === chip.id ? 'on' : ''}`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center mt-2">
            <div className="w-12 h-12 rounded-full bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center mx-auto mb-3">
              <Tag size={20} />
            </div>
            <p className="font-semibold text-[15px] text-[var(--ink)]">
              {t('You’re all caught up', 'Estás al día')}
            </p>
            <p className="t-body mt-1">
              {t(
                'Family list updates and price drops will show up here.',
                'Aquí verás actividad familiar y alertas de precios.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-4 pb-4">
            {todayList.length > 0 && (
              <div>
                <div className="t-meta font-bold mb-2">{t('TODAY', 'HOY')}</div>
                <div className="sa-group">
                  {todayList.map((n) => (
                    <div key={n.id} className="sa-srow items-start">
                      <span className="w-10 h-10 rounded-full bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
                        <Users size={18} />
                      </span>
                      <div className="flex-1 min-w-0 font-normal leading-snug">
                        <p className="text-[14px] text-[var(--ink)]">{n.message}</p>
                        <span className="t-meta mt-0.5 block">
                          {new Date(n.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {!n.read && (
                        <i className="w-2 h-2 rounded-full bg-[var(--action)] mt-1.5 flex-none" />
                      )}
                      <button
                        type="button"
                        onClick={() => deleteNotification(n.id)}
                        className="sa-hit-48 w-9 h-9 grid place-items-center text-[var(--ink-muted)]"
                        aria-label={t('Delete', 'Eliminar')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {earlierList.length > 0 && (
              <div>
                <div className="t-meta font-bold mb-2">{t('EARLIER', 'ANTERIORES')}</div>
                <div className="sa-group">
                  {earlierList.map((n) => (
                    <div key={n.id} className="sa-srow items-start">
                      <span className="w-10 h-10 rounded-full bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
                        <Users size={18} />
                      </span>
                      <div className="flex-1 min-w-0 font-normal leading-snug">
                        <p className="text-[14px] text-[var(--ink)]">{n.message}</p>
                        <span className="t-meta mt-0.5 block">
                          {new Date(n.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteNotification(n.id)}
                        className="sa-hit-48 w-9 h-9 grid place-items-center text-[var(--ink-muted)]"
                        aria-label={t('Delete', 'Eliminar')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
