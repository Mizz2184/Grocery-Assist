'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

interface TopBarProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  right?: React.ReactNode;
}

export default function TopBar({
  title,
  subtitle,
  onBack,
  showBack = true,
  right,
}: TopBarProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (window.history.length > 1) {
      router.back();
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <header className="flex items-center justify-between px-4 pt-safe pb-3 gap-3">
      {showBack ? (
        <button
          type="button"
          onClick={handleBack}
          className="sa-icon-btn"
          aria-label="Go back"
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>
      ) : (
        <span className="sa-icon-btn ghost" aria-hidden="true" />
      )}

      <div className="flex-1 text-center min-w-0">
        {title && (
          <h1 className="text-[18px] font-semibold leading-tight text-[var(--ink)] truncate">
            {title}
          </h1>
        )}
        {subtitle && (
          <p className="text-[12px] font-medium text-[var(--ink-muted)] truncate mt-0.5">
            {subtitle}
          </p>
        )}
      </div>

      {right ? right : <span className="sa-icon-btn ghost" aria-hidden="true" />}
    </header>
  );
}
