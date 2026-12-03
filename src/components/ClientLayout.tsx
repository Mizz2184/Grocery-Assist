'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import TabBar from './mobile/TabBar';
import CapacitorBridge from './mobile/CapacitorBridge';

interface ClientLayoutProps {
  children: React.ReactNode;
}

const TAB_BAR_ROUTES = [
  '/dashboard',
  '/product-search',
  '/grocery-list',
  '/receipts',
  '/profile',
  '/settings',
  '/stores',
  '/family',
  '/notifications',
];

export default function ClientLayout({ children }: ClientLayoutProps) {
  const pathname = usePathname() || '/';

  const showTabBar = TAB_BAR_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  // Nested detail pages like /family/invitations/[id] hide the tab bar
  const isFullScreenSubroute =
    pathname.startsWith('/family/invitations') ||
    pathname.startsWith('/shared-list') ||
    pathname.startsWith('/barcode-scanner');

  const displayTabBar = showTabBar && !isFullScreenSubroute;

  return (
    <div className="min-h-dvh w-full bg-[var(--canvas)] text-[var(--ink)] flex justify-center">
      <CapacitorBridge />
      <div className="w-full max-w-[480px] min-h-dvh bg-[var(--canvas)] relative flex flex-col">
        <main className={`flex-1 flex flex-col ${displayTabBar ? 'pb-28' : ''}`}>
          {children}
        </main>
        {displayTabBar && <TabBar />}
      </div>
    </div>
  );
}
