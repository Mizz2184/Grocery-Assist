'use client';

import React from 'react';
import { ShoppingBag } from 'lucide-react';

interface LoadingAnimationProps {
  text?: string;
  className?: string;
}

const LoadingAnimation: React.FC<LoadingAnimationProps> = ({
  text = 'Loading...',
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center p-8 ${className}`}>
      <div className="relative w-16 h-16 rounded-2xl bg-[var(--mint)] flex items-center justify-center text-[var(--brand-green)]">
        <ShoppingBag size={28} strokeWidth={2.2} className="animate-pulse" />
        <span className="absolute inset-0 rounded-2xl border-2 border-[var(--brand-green)]/20 animate-ping" />
      </div>
      {text && (
        <p className="mt-4 text-[14px] font-medium text-[var(--ink-muted)] text-center">
          {text}
        </p>
      )}
    </div>
  );
};

export default LoadingAnimation;
