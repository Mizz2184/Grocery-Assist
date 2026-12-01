'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import LoadingAnimation from '@/components/LoadingAnimation';
import WelcomeView from '@/components/mobile/WelcomeView';

export default function Home() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/dashboard');
    }
  }, [user, isLoading, router]);

  if (isLoading || user) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
        <LoadingAnimation text="Preparing Shop Assist..." />
      </div>
    );
  }

  return <WelcomeView />;
}
