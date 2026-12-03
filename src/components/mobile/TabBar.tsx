'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ScanBarcode, ListChecks, User } from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';

export default function TabBar() {
  const pathname = usePathname() || '';
  const { groceryListCount, t } = useAppContext();

  const isHome = pathname === '/dashboard' || pathname === '/stores';
  const isSearch = pathname.startsWith('/product-search');
  const isScan = pathname.startsWith('/barcode-scanner') || pathname.startsWith('/receipts');
  const isList = pathname.startsWith('/grocery-list');
  const isProfile =
    pathname.startsWith('/profile') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/family') ||
    pathname.startsWith('/notifications');

  return (
    <nav className="sa-tabbar" aria-label="Main navigation">
      <Link
        href="/dashboard"
        aria-current={isHome ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 min-h-[48px] w-[64px] text-[11px] relative transition-transform active:scale-95 ${
          isHome ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <span
          className={`w-12 h-7 rounded-full grid place-items-center transition-colors ${
            isHome ? 'bg-[var(--mint)]' : ''
          }`}
        >
          <Home size={20} strokeWidth={isHome ? 2.3 : 1.8} />
        </span>
        <span>{t('Home', 'Inicio')}</span>
      </Link>

      <Link
        href="/product-search"
        aria-current={isSearch ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 min-h-[48px] w-[64px] text-[11px] relative transition-transform active:scale-95 ${
          isSearch ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <span
          className={`w-12 h-7 rounded-full grid place-items-center transition-colors ${
            isSearch ? 'bg-[var(--mint)]' : ''
          }`}
        >
          <Search size={20} strokeWidth={isSearch ? 2.3 : 1.8} />
        </span>
        <span>{t('Search', 'Buscar')}</span>
      </Link>

      <Link
        href="/barcode-scanner"
        aria-current={isScan ? 'page' : undefined}
        className="flex flex-col items-center gap-1 min-h-[48px] w-[64px] text-[11px] relative -mt-7 text-[var(--ink-muted)] font-medium transition-transform active:scale-95"
        aria-label={t('Scan barcode', 'Escanear código')}
      >
        <span
          className={`w-14 h-14 rounded-full flex items-center justify-center border-[5px] border-[var(--canvas)] text-white shadow-sm ${
            isScan ? 'bg-[var(--brand-green-600)]' : 'bg-[var(--brand-green)]'
          }`}
        >
          <ScanBarcode size={24} strokeWidth={2} />
        </span>
        <span className={isScan ? 'text-[var(--brand-green)] font-bold' : ''}>
          {t('Scan', 'Escanear')}
        </span>
      </Link>

      <Link
        href="/grocery-list"
        aria-current={isList ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 min-h-[48px] w-[64px] text-[11px] relative transition-transform active:scale-95 ${
          isList ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <span
          className={`w-12 h-7 rounded-full grid place-items-center transition-colors ${
            isList ? 'bg-[var(--mint)]' : ''
          }`}
        >
          <ListChecks size={20} strokeWidth={isList ? 2.3 : 1.8} />
        </span>
        <span>{t('My List', 'Mi Lista')}</span>
        {groceryListCount > 0 && (
          <span className="absolute -top-0.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--action-ink)] text-white text-[10px] font-bold flex items-center justify-center num">
            {groceryListCount > 99 ? '99+' : groceryListCount}
          </span>
        )}
      </Link>

      <Link
        href="/profile"
        aria-current={isProfile ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 min-h-[48px] w-[64px] text-[11px] relative transition-transform active:scale-95 ${
          isProfile ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <span
          className={`w-12 h-7 rounded-full grid place-items-center transition-colors ${
            isProfile ? 'bg-[var(--mint)]' : ''
          }`}
        >
          <User size={20} strokeWidth={isProfile ? 2.3 : 1.8} />
        </span>
        <span>{t('Profile', 'Perfil')}</span>
      </Link>
    </nav>
  );
}
