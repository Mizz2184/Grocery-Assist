import { FamilyInvitation } from '@/types/family';
import axios from 'axios';

/**
 * Email service for sending notifications
 * 
 * This is a mock implementation that simulates sending emails.
 * In a production environment, you would integrate with an actual email service.
 */

// Loops.so API configuration (server-side secrets only — never expose via NEXT_PUBLIC_)
const LOOPS_API_KEY = process.env.LOOPS_API_KEY;
const LOOPS_API_URL = 'https://app.loops.so/api/v1/transactional';
const LOOPS_INVITATION_TEMPLATE_ID = process.env.LOOPS_INVITATION_TRANSACTIONAL_ID;

/**
 * Send a family invitation email using Loops.so
 */
export async function sendFamilyInvitationEmail(
  invitation: FamilyInvitation,
  familyName: string,
  inviterName: string
): Promise<boolean> {
  if (!LOOPS_API_KEY || !LOOPS_INVITATION_TEMPLATE_ID) {
    console.warn('Loops email service is not configured on the server; skipping email send.');
    return false;
  }

  try {
    const invitationLink = generateInvitationLink(invitation.id);

    const response = await axios.post(
      LOOPS_API_URL,
      {
        transactionalId: LOOPS_INVITATION_TEMPLATE_ID,
        email: invitation.email,
        dataVariables: {
          inviteName: inviterName,
          familyName: familyName,
          invitationLink: invitationLink,
          role: invitation.role,
          expiresAt: invitation.expires_at,
        },
      },
      {
        timeout: 10000,
        headers: {
          Authorization: `Bearer ${LOOPS_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (response.data?.success) {
      return true;
    }

    console.error('Failed to send invitation email:', response.data?.error || 'Unknown error');
    return false;
  } catch (error: any) {
    // Never log request headers (contains Authorization bearer token)
    console.error('Error sending invitation email:', {
      message: error?.message || 'Unknown error',
      status: error?.response?.status,
    });
    return false;
  }
}

/**
 * Generate an invitation link
 */
export function generateInvitationLink(invitationId: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://shop-assist.vercel.app';
  console.log('Generating invitation link with:', { baseUrl, invitationId });
  return `${baseUrl}/family/invitations/${invitationId}`;
} 