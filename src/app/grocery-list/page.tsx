'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trash2,
  Check,
  Minus,
  Plus,
  X,
  Tag,
  ChevronRight,
  ChevronDown,
  Share2,
  Store,
  Search,
  ScanBarcode,
  Receipt,
} from 'lucide-react';
import { Product } from '@/types/product';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAppFamily } from '@/contexts/FamilyContext';
import { getFallbackProductImage, getStoreInfo } from '@/lib/stores';
import TopBar from '@/components/mobile/TopBar';
import LoadingAnimation from '@/components/LoadingAnimation';
import { useToast } from '@/hooks/use-toast';

export default function GroceryListPage() {
  const router = useRouter();
  const { formatPrice, setGroceryListCount, t } = useAppContext();
  const { user, isLoading: authLoading, getAccessToken } = useAuth();
  const { currentFamily, sharedLists } = useAppFamily();
  const { toast } = useToast();

  const [listMode, setListMode] = useState<'personal' | 'family'>('personal');
  const [items, setItems] = useState<Product[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [groupByStore, setGroupByStore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [shoppingMode, setShoppingMode] = useState(false);

  const userId = user?.id;

  useEffect(() => {
    if (!authLoading && !userId) {
      router.replace('/login');
    }
  }, [userId, authLoading, router]);

  useEffect(() => {
    let active = true;
    const fetchList = async () => {
      if (!userId) return;
      setIsLoading(true);
      try {
        const token = await getAccessToken();
        if (!token || !active) return;

        const res = await fetch('/api/grocery-list', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) throw new Error('Failed');
        const json = await res.json();
        const data: Product[] = json.data || [];
        if (!active) return;
        setItems(data);
        setGroceryListCount(data.length);

        const savedChecks = localStorage.getItem('sa_checked_items');
        if (savedChecks) {
          try {
            setCheckedIds(JSON.parse(savedChecks));
          } catch {
            // ignore
          }
        }
        const savedQtys = localStorage.getItem('sa_item_quantities');
        if (savedQtys) {
          try {
            setQuantities(JSON.parse(savedQtys));
          } catch {
            // ignore
          }
        }
      } catch {
        if (active) {
          toast({
            title: t('Could not load list', 'No se pudo cargar la lista'),
            variant: 'destructive',
          });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchList();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem('sa_checked_items', JSON.stringify(next));
      return next;
    });
  };

  const updateQty = (id: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[id] || 1;
      const nextVal = Math.max(1, current + delta);
      const next = { ...prev, [id]: nextVal };
      localStorage.setItem('sa_item_quantities', JSON.stringify(next));
      return next;
    });
  };

  const removeItem = async (id: string) => {
    try {
      const token = await getAccessToken();
      if (!token) return;

      const res = await fetch(`/api/grocery-list?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed');

      const nextItems = items.filter((item) => item.id !== id);
      setItems(nextItems);
      setGroceryListCount(nextItems.length);
    } catch {
      toast({
        title: t('Could not remove item', 'No se pudo eliminar'),
        variant: 'destructive',
      });
    }
  };

  const clearChecked = async () => {
    const picked = items.filter((i) => checkedIds[i.id]);
    if (picked.length === 0) return;

    for (const item of picked) {
      await removeItem(item.id);
    }
    setCheckedIds({});
    localStorage.removeItem('sa_checked_items');
    toast({
      title: t('Cleared picked-up items', 'Artículos recogidos eliminados'),
    });
  };

  const handleShareList = async () => {
    const lines = items.map(
      (i) => `• ${quantities[i.id] || 1}x ${i.name} (${formatPrice((i.price || 0) * (quantities[i.id] || 1))})`
    );
    const text = `${t('Shop Assist List', 'Lista Shop Assist')}\n${lines.join('\n')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Shop Assist', text });
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: t('List copied to clipboard', 'Lista copiada') });
    } catch {
      // ignore
    }
  };

  const displayedItems = useMemo(() => {
    if (!groupByStore) return items;
    return [...items].sort((a, b) => (a.store || '').localeCompare(b.store || ''));
  }, [items, groupByStore]);

  const pickedCount = useMemo(
    () => items.filter((i) => checkedIds[i.id]).length,
    [items, checkedIds]
  );

  const estimatedTotal = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.price) || 0) * (quantities[i.id] || 1), 0),
    [items, quantities]
  );
  const estimatedSubtotal = Math.round(estimatedTotal * 1.14);
  const estimatedSavings = Math.max(0, estimatedSubtotal - estimatedTotal);

  if (authLoading || isLoading) {
    return (
      <div className="flex-1 flex flex-col">
        <TopBar title={t('My List', 'Mi Lista')} subtitle={t('Weekly shop', 'Compra semanal')} />
        <div className="px-4 space-y-3 mt-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 bg-[var(--surface)] rounded-[20px] p-2.5 pr-3 animate-pulse"
            >
              <div className="w-6 h-6 rounded-[8px] bg-[var(--canvas)] flex-none" />
              <div className="w-16 h-16 rounded-[16px] bg-[var(--canvas)] flex-none" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded bg-[var(--canvas)]" />
                <div className="h-3 w-1/2 rounded bg-[var(--canvas)]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('My List', 'Mi Lista')}
        subtitle={
          items.length > 0
            ? `${t('Weekly shop', 'Compra semanal')} · ${items.length} ${t('items', 'productos')}`
            : t('Weekly shop', 'Compra semanal')
        }
        right={
          items.length > 0 ? (
            <button
              type="button"
              onClick={clearChecked}
              className="sa-icon-btn"
              aria-label={t('Clear picked up', 'Limpiar recogidos')}
              title={t('Clear picked up', 'Limpiar recogidos')}
            >
              <Trash2 size={18} />
            </button>
          ) : undefined
        }
      />

      <div className="px-4 flex-1 flex flex-col">
        {/* Personal vs Family Switch */}
        <div className="sa-seg mb-3">
          <button
            type="button"
            onClick={() => setListMode('personal')}
            className={listMode === 'personal' ? 'on' : ''}
          >
            {t('Personal', 'Personal')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!currentFamily) {
                router.push('/family');
              } else {
                setListMode('family');
              }
            }}
            className={listMode === 'family' ? 'on' : ''}
          >
            {currentFamily
              ? `${t('Family', 'Familia')} · ${currentFamily.name}`
              : t('Family', 'Familia')}
          </button>
        </div>

        {/* Family Shared Lists Quick View */}
        {listMode === 'family' && currentFamily && (
          <div className="mb-4">
            <div className="sa-group">
              {sharedLists.length === 0 ? (
                <div className="p-4 text-center">
                  <p className="t-body mb-3">
                    {t('No shared lists in this family group yet.', 'Aún no hay listas compartidas.')}
                  </p>
                  <Link href="/family" className="sa-btn sa-btn-primary sa-btn-sm">
                    {t('Manage in Family', 'Administrar en Familia')}
                  </Link>
                </div>
              ) : (
                sharedLists.map((list) => (
                  <Link
                    key={list.id}
                    href={`/shared-list/${list.id}`}
                    className="sa-srow justify-between"
                  >
                    <span className="lead">
                      <Store size={18} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <b className="text-[14px] block text-[var(--ink)] truncate">{list.name}</b>
                      <span className="t-meta">{currentFamily.name}</span>
                    </div>
                    <ChevronRight size={18} className="text-[var(--ink-muted)]" />
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

        {/* Screen 12: Empty List */}
        {listMode === 'personal' && items.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
            <div className="relative w-[200px] h-[170px] mb-5">
              <div className="absolute inset-x-7 inset-y-5 rounded-full bg-[var(--mint)]" />
              <div className="absolute left-7 top-10 w-[82px] h-[82px] rounded-[22px] bg-[var(--surface)] grid place-items-center -rotate-6 shadow-[var(--shadow-card)]">
                <img src="/images/products/apple.svg" alt="" className="w-[58px] h-[58px]" />
              </div>
              <div className="absolute right-6 top-14 w-[82px] h-[82px] rounded-[22px] bg-[var(--surface)] grid place-items-center rotate-6 shadow-[var(--shadow-card)]">
                <img src="/images/products/broccoli.svg" alt="" className="w-[58px] h-[58px]" />
              </div>
            </div>

            <h2 className="t-title">{t('Your list is empty', 'Tu lista está vacía')}</h2>
            <p className="t-body mt-2 mb-6 max-w-[280px]">
              {t(
                'Search or scan products and tap + to add them. We’ll tell you which store is cheapest.',
                'Busca o escanea productos y toca + para agregarlos. Te diremos qué tienda es más barata.'
              )}
            </p>

            <Link href="/product-search" className="sa-btn sa-btn-primary w-[240px]">
              <Search size={20} />
              <span>{t('Search products', 'Buscar productos')}</span>
            </Link>
            <Link href="/barcode-scanner" className="sa-btn sa-btn-ghost w-[240px] mt-2.5">
              <ScanBarcode size={20} />
              <span>{t('Scan a barcode', 'Escanear código')}</span>
            </Link>
            <Link href="/receipts" className="sa-btn sa-btn-ghost w-[240px] mt-2.5">
              <Receipt size={20} />
              <span>{t('Scan a receipt', 'Escanear recibo')}</span>
            </Link>
          </div>
        )}

        {/* Screen 11: Populated List */}
        {listMode === 'personal' && items.length > 0 && (
          <>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[13px] font-medium text-[var(--ink-muted)]">
                <b className="text-[var(--ink)] num">
                  {pickedCount} {t('of', 'de')} {items.length}
                </b>{' '}
                {t('picked up', 'recogidos')}
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href="/receipts"
                  className="text-[13px] font-semibold text-[var(--brand-green)] inline-flex items-center gap-1"
                >
                  <Receipt size={14} />
                  <span>{t('Receipt', 'Recibo')}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setGroupByStore(!groupByStore)}
                  className="text-[13px] font-medium text-[var(--ink-muted)] inline-flex items-center gap-1"
                >
                  <span>
                    {groupByStore
                      ? t('Grouped by store', 'Agrupado por tienda')
                      : t('Group by store', 'Agrupar por tienda')}
                  </span>
                  <ChevronDown size={14} strokeWidth={2.4} />
                </button>
              </div>
            </div>

            <div className="space-y-3 mb-5">
              {displayedItems.map((item) => {
                const got = !!checkedIds[item.id];
                const qty = quantities[item.id] || 1;
                const storeInfo = getStoreInfo(item.store);
                const fallbackImg = getFallbackProductImage(item.name, item.category);
                const lineTotal = (Number(item.price) || 0) * qty;

                return (
                  <div
                    key={item.id}
                    className="relative flex items-center gap-3 bg-[var(--surface)] rounded-[20px] p-2.5 pr-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleChecked(item.id)}
                      aria-label={t('Mark picked up', 'Marcar como recogido')}
                      className={`sa-hit-48 w-6 h-6 rounded-[8px] border-2 grid place-items-center flex-none transition-colors ${
                        got
                          ? 'bg-[var(--brand-green)] border-[var(--brand-green)] text-white'
                          : 'bg-[var(--surface)] border-[var(--border)]'
                      }`}
                    >
                      {got && <Check size={14} strokeWidth={3} />}
                    </button>

                    <div
                      className={`w-[64px] h-[64px] rounded-[16px] bg-white border border-[var(--border)]/40 grid place-items-center flex-none p-1.5 overflow-hidden ${
                        got ? 'opacity-55' : ''
                      }`}
                    >
                      <img
                        src={item.imageUrl || fallbackImg}
                        alt={item.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = fallbackImg;
                        }}
                        className="w-12 h-12 object-contain"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3
                        className={`text-[15px] font-semibold pr-7 truncate ${
                          got ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                        }`}
                      >
                        {item.name}
                      </h3>
                      <p className="t-meta mt-0.5 mb-1.5 truncate">
                        {[item.brand, storeInfo.name].filter(Boolean).join(' · ')}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-bold text-[15px] num ${
                            got ? 'text-[var(--ink-muted)]' : 'text-[var(--brand-green)]'
                          }`}
                        >
                          {formatPrice(lineTotal)}
                        </span>
                        <div className="sa-stepper sm">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                            aria-label={t('Decrease', 'Disminuir')}
                          >
                            <Minus size={14} strokeWidth={2.4} />
                          </button>
                          <b>{qty}</b>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                            aria-label={t('Increase', 'Aumentar')}
                          >
                            <Plus size={14} strokeWidth={2.4} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={t('Remove item', 'Eliminar')}
                      className="sa-hit-48 absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[var(--canvas)] grid place-items-center text-[var(--ink-muted)]"
                    >
                      <X size={12} strokeWidth={2.6} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Estimated Summary Card */}
            <div className="bg-[var(--surface)] rounded-[24px] p-4 shadow-[var(--shadow-card)] mb-4">
              <Link href="/stores" className="sa-mintbar mb-3.5 py-2.5 px-3">
                <span className="lead w-8 h-8">
                  <Tag size={16} />
                </span>
                <div className="flex-1 min-w-0">
                  <b className="text-[13px] block text-[var(--ink)]">
                    {t('Cheapest at Maxi Palí', 'Más barato en Maxi Palí')}
                  </b>
                  <span className="text-[12px] text-[var(--ink-muted)]">
                    {t('Est. savings', 'Ahorro est.')} {formatPrice(estimatedSavings)}
                  </span>
                </div>
                <ChevronRight size={18} className="text-[var(--brand-green)] flex-none" />
              </Link>

              <div className="flex justify-between text-[14px] text-[var(--ink-muted)] mb-2">
                <span>{t('Estimated subtotal', 'Subtotal estimado')}</span>
                <b className="text-[var(--ink)] font-semibold num">
                  {formatPrice(estimatedSubtotal)}
                </b>
              </div>
              <div className="flex justify-between text-[14px] text-[var(--ink-muted)] mb-2.5">
                <span>{t('Savings vs. other stores', 'Ahorro vs. otras tiendas')}</span>
                <b className="text-[var(--brand-green)] font-semibold num">
                  −{formatPrice(estimatedSavings)}
                </b>
              </div>
              <div className="flex justify-between items-baseline border-t border-[var(--border)] pt-2.5 mb-3.5">
                <span className="text-[16px] font-bold text-[var(--ink)]">
                  {t('Estimated total', 'Total estimado')}
                </span>
                <b className="text-[22px] font-extrabold text-[var(--ink)] num">
                  {formatPrice(estimatedTotal)}
                </b>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleShareList}
                  className="sa-btn-square"
                  aria-label={t('Share list', 'Compartir lista')}
                >
                  <Share2 size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => setShoppingMode(!shoppingMode)}
                  className="sa-btn sa-btn-primary flex-1"
                >
                  <Store size={20} />
                  <span>
                    {shoppingMode
                      ? t('Shopping in progress…', 'Comprando…')
                      : t('Start shopping', 'Iniciar compra')}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
