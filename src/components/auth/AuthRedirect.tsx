'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function AuthRedirect() {
  const router = useRouter();
  const { user, getAccessToken } = useAuth();

  useEffect(() => {
    const handlePendingInvitation = async () => {
      try {
        const pendingInvitationId = localStorage.getItem('pendingInvitation');
        const pendingAction = localStorage.getItem('pendingInvitationAction');

        if (!pendingInvitationId || !user) return;

        const token = await getAccessToken();
        if (!token) return;

        if (pendingAction === 'accept' || pendingAction === 'reject') {
          const response = await fetch(`/api/family/invitations/${pendingInvitationId}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ action: pendingAction }),
          });

          if (response.ok) {
            localStorage.removeItem('pendingInvitation');
            localStorage.removeItem('pendingInvitationAction');
            router.push(pendingAction === 'accept' ? '/family' : '/dashboard');
          } else {
            router.push(`/family/invitations/${pendingInvitationId}`);
          }
        } else {
          router.push(`/family/invitations/${pendingInvitationId}`);
        }
      } catch (error) {
        console.error('Error handling pending invitation:', error);
      }
    };

    handlePendingInvitation();
  }, [router, user, getAccessToken]);

  return null;
}
