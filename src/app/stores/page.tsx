'use client';

import Link from 'next/link';
import { Search, Sparkles, Tag, RefreshCw, ChevronRight } from 'lucide-react';
import { STORES } from '@/lib/stores';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function StoresPage() {
  const {
    language,
    defaultStore,
    setDefaultStore,
    compareAllStores,
    setCompareAllStores,
    t,
  } = useAppContext();

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('Stores', 'Supermercados')}
        right={
          <Link href="/product-search" className="sa-icon-btn" aria-label={t('Search', 'Buscar')}>
            <Search size={20} />
          </Link>
        }
      />

      <div className="px-4 flex-1">
        <div className="sa-mintbar mb-4">
          <span className="lead">
            <Sparkles size={18} />
          </span>
          <div className="flex-1 min-w-0">
            <b className="text-[14px] block text-[var(--ink)]">
              {t('Compare all stores', 'Comparar todas las tiendas')}
            </b>
            <span className="text-[12px] text-[var(--ink-muted)]">
              {t('Search every supermarket at once', 'Buscar en todos los supermercados')}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={compareAllStores}
            onClick={() => setCompareAllStores(!compareAllStores)}
            className={`sa-tgl ${compareAllStores ? 'on' : ''}`}
          />
        </div>

        <div className="flex items-center justify-between mb-3">
          <h2 className="t-section">{t('Supermarkets', 'Supermercados')}</h2>
          <span className="t-meta">5 {t('stores', 'tiendas')}</span>
        </div>

        <div className="space-y-3">
          {STORES.map((store) => {
            const isDefault = defaultStore === store.id;
            return (
              <div
                key={store.id}
                onClick={() => setDefaultStore(store.id)}
                className="flex items-center gap-3 bg-[var(--surface)] rounded-[20px] p-3.5 cursor-pointer"
              >
                <span className={`sa-mono lg ${store.monoClass}`}>{store.shortCode}</span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15px] font-semibold text-[var(--ink)]">{store.name}</h3>
                  <p className="t-meta mt-0.5 truncate">
                    {language === 'es' ? store.descriptionEs : store.description}
                  </p>
                  <div className="t-meta mt-1 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Tag size={12} />
                      {store.itemCount} {t('items', 'productos')}
                    </span>
                    <span className="opacity-50">·</span>
                    <span className="inline-flex items-center gap-1">
                      <RefreshCw size={12} />
                      {language === 'es' ? store.updatedLabelEs : store.updatedLabel}
                    </span>
                  </div>
                </div>

                {isDefault ? (
                  <span className="sa-badge sa-badge-stock">
                    {t('Default', 'Principal')}
                  </span>
                ) : (
                  <Link
                    href={`/product-search?store=${store.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="p-2 text-[var(--ink-muted)]"
                    aria-label={store.name}
                  >
                    <ChevronRight size={18} />
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        <p className="t-meta text-center mt-5 pb-4">
          {t(
            'Prices are collected from each store’s website and may differ in-store.',
            'Los precios provienen del sitio web de cada tienda y pueden variar en sucursal.'
          )}
        </p>
      </div>
    </div>
  );
}
