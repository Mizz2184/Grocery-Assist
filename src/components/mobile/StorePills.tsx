'use client';

import { Store } from 'lucide-react';
import { STORES, StoreId } from '@/lib/stores';
import { useAppContext } from '@/contexts/AppContext';

interface StorePillsProps {
  selectedStore: StoreId | 'all';
  onSelect: (store: StoreId | 'all') => void;
  includeAll?: boolean;
}

export default function StorePills({
  selectedStore,
  onSelect,
  includeAll = true,
}: StorePillsProps) {
  const { t } = useAppContext();

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 py-0.5">
      {includeAll && (
        <button
          type="button"
          onClick={() => onSelect('all')}
          className={`inline-flex items-center gap-2 h-[42px] pl-[5px] pr-3.5 rounded-full text-[13px] whitespace-nowrap flex-none border transition-colors ${
            selectedStore === 'all'
              ? 'bg-[var(--brand-primary-bg)] text-white font-bold border-[var(--brand-primary-bg)]'
              : 'bg-[var(--surface)] text-[var(--ink)] font-medium border-[var(--border)]'
          }`}
        >
          <span
            className={`w-8 h-8 rounded-full grid place-items-center ${
              selectedStore === 'all'
                ? 'bg-white text-[var(--brand-primary-bg)]'
                : 'bg-[var(--canvas)] text-[var(--ink-muted)]'
            }`}
          >
            <Store size={16} />
          </span>
          <span>{t('All stores', 'Todas')}</span>
        </button>
      )}

      {STORES.map((store) => {
        const active = selectedStore === store.id;
        return (
          <button
            key={store.id}
            type="button"
            onClick={() => onSelect(store.id)}
            className={`inline-flex items-center gap-2 h-[42px] pl-[5px] pr-3.5 rounded-full text-[13px] whitespace-nowrap flex-none border transition-colors ${
              active
                ? 'bg-[var(--brand-primary-bg)] text-white font-bold border-[var(--brand-primary-bg)]'
                : 'bg-[var(--surface)] text-[var(--ink)] font-medium border-[var(--border)]'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-full grid place-items-center ${
                active ? 'bg-white' : 'bg-[var(--canvas)]'
              }`}
            >
              <span className={`sa-mono xs ${store.monoClass}`}>{store.shortCode}</span>
            </span>
            <span>{store.name}</span>
          </button>
        );
      })}
    </div>
  );
}
