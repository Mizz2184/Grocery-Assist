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
  const isScan = pathname.startsWith('/barcode-scanner');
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
        className={`flex flex-col items-center gap-1 w-[62px] text-[11px] relative ${
          isHome ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <Home size={22} strokeWidth={isHome ? 2.3 : 1.8} />
        <span>{t('Home', 'Inicio')}</span>
      </Link>

      <Link
        href="/product-search"
        className={`flex flex-col items-center gap-1 w-[62px] text-[11px] relative ${
          isSearch ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <Search size={22} strokeWidth={isSearch ? 2.3 : 1.8} />
        <span>{t('Search', 'Buscar')}</span>
      </Link>

      <Link
        href="/barcode-scanner"
        className="flex flex-col items-center gap-1 w-[62px] text-[11px] relative -mt-7 text-[var(--ink-muted)] font-medium"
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
        className={`flex flex-col items-center gap-1 w-[62px] text-[11px] relative ${
          isList ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <ListChecks size={22} strokeWidth={isList ? 2.3 : 1.8} />
        <span>{t('My List', 'Mi Lista')}</span>
        {groceryListCount > 0 && (
          <span className="absolute -top-1 right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--action)] text-white text-[10px] font-bold flex items-center justify-center num">
            {groceryListCount > 99 ? '99+' : groceryListCount}
          </span>
        )}
      </Link>

      <Link
        href="/profile"
        className={`flex flex-col items-center gap-1 w-[62px] text-[11px] relative ${
          isProfile ? 'text-[var(--brand-green)] font-bold' : 'text-[var(--ink-muted)] font-medium'
        }`}
      >
        <User size={22} strokeWidth={isProfile ? 2.3 : 1.8} />
        <span>{t('Profile', 'Perfil')}</span>
      </Link>
    </nav>
  );
}
