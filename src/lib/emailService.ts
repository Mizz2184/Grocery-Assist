import { Resend } from 'resend';
import axios from 'axios';
import { FamilyInvitation } from '@/types/family';

export interface EmailDeliveryResult {
  sent: boolean;
  provider: 'resend' | 'loops' | 'none';
  emailId?: string;
  error?: string;
}

const LOOPS_API_URL = 'https://app.loops.so/api/v1/transactional';
const DEFAULT_FROM_ADDRESS = 'Shop Assist <invites@paynecomputervision.com>';
const DEFAULT_REPLY_TO = 'work@paynecomputervision.com';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PRODUCTION_APP_URL = 'https://shop-assist.vercel.app';

/**
 * Generate an invitation link.
 * Always prefers the canonical production domain (https://shop-assist.vercel.app)
 * so Android App Links open inside the Shop Assist app instead of Vercel preview URLs.
 */
export function generateInvitationLink(invitationId: string, origin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const isLocalDev =
    origin &&
    (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'));
  const rawBase = configured || (isLocalDev ? origin : PRODUCTION_APP_URL);
  const baseUrl = rawBase.replace(/\/+$/, '');
  return `${baseUrl}/family/invitations/${invitationId}`;
}

function buildInvitationHtml(params: {
  inviterName: string;
  familyName: string;
  role: string;
  invitationLink: string;
  expiresDate: string;
}): string {
  const inviter = escapeHtml(params.inviterName);
  const family = escapeHtml(params.familyName);
  const role = escapeHtml(params.role);
  const link = escapeHtml(params.invitationLink);
  const expires = escapeHtml(params.expiresDate);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:24px;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
    <tr>
      <td style="background:#009e49;padding:24px 28px;color:#ffffff;">
        <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;font-weight:600;">Shop Assist · Family Group</div>
        <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;font-weight:700;">You're invited to join ${family}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#374151;">
          <strong>${inviter}</strong> invited you to join the <strong>${family}</strong> family group on Shop Assist as an <strong>${role}</strong> so you can share grocery lists and compare supermarket prices together.
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${link}" style="display:inline-block;background:#009e49;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 28px;border-radius:12px;">
            Accept Invitation
          </a>
        </div>
        <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#6b7280;">
          Or open this link in your browser or Shop Assist app:
        </p>
        <p style="margin:0 0 18px;font-size:12px;word-break:break-all;color:#009e49;">
          <a href="${link}" style="color:#009e49;">${link}</a>
        </p>
        <p style="margin:0;font-size:12px;color:#9ca3af;">
          This invitation expires on ${expires}. If you didn't expect this invitation, you can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildInvitationText(params: {
  inviterName: string;
  familyName: string;
  role: string;
  invitationLink: string;
  expiresDate: string;
}): string {
  return [
    `You're invited to join "${params.familyName}" on Shop Assist!`,
    '',
    `${params.inviterName} invited you to join the "${params.familyName}" family group as an ${params.role} so you can share grocery lists and compare prices together.`,
    '',
    `Accept your invitation here: ${params.invitationLink}`,
    '',
    `This invitation expires on ${params.expiresDate}.`,
  ].join('\n');
}

/**
 * Send a family invitation email using the official Resend Node.js SDK
 * (falls back to Loops.so only if RESEND_API_KEY is not set).
 */
export async function sendFamilyInvitationEmail(
  invitation: Pick<FamilyInvitation, 'id' | 'email' | 'role' | 'expires_at'>,
  familyName: string,
  inviterName: string,
  origin?: string,
  options?: { isResend?: boolean }
): Promise<EmailDeliveryResult> {
  const invitationLink = generateInvitationLink(invitation.id, origin);
  const expiresDate = new Date(invitation.expires_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // 1. Official Resend Node.js SDK (server-side RESEND_API_KEY only)
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);
    const fromAddress = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM_ADDRESS;
    const replyToAddress = process.env.EMAIL_REPLY_TO?.trim() || DEFAULT_REPLY_TO;
    const subject = `${inviterName} invited you to join ${familyName} on Shop Assist`;
    const html = buildInvitationHtml({
      inviterName,
      familyName,
      role: invitation.role,
      invitationLink,
      expiresDate,
    });
    const text = buildInvitationText({
      inviterName,
      familyName,
      role: invitation.role,
      invitationLink,
      expiresDate,
    });

    const idempotencyKey = options?.isResend
      ? `family-invitation-resend/${invitation.id}-${Date.now()}`
      : `family-invitation/${invitation.id}`;

    const { data, error } = await resend.emails.send(
      {
        from: fromAddress,
        to: [invitation.email],
        replyTo: replyToAddress,
        subject,
        html,
        text,
        tags: [{ name: 'category', value: 'family_invitation' }],
      },
      {
        idempotencyKey,
      }
    );

    if (error) {
      console.error('Resend invitation email error:', {
        name: error.name,
        message: error.message,
      });
      return {
        sent: false,
        provider: 'resend',
        error: error.message || 'Resend could not deliver this email.',
      };
    }

    return {
      sent: true,
      provider: 'resend',
      emailId: data?.id,
    };
  }

  // 2. Fallback to Loops.so only if Resend is not configured
  const loopsApiKey = (
    process.env.LOOPS_API_KEY ||
    process.env.NEXT_PUBLIC_LOOPS_API_KEY ||
    ''
  ).trim();
  const loopsTemplateId = (
    process.env.LOOPS_INVITATION_TRANSACTIONAL_ID ||
    process.env.NEXT_PUBLIC_LOOPS_INVITATION_TRANSACTIONAL_ID ||
    ''
  ).trim();

  if (loopsApiKey && loopsTemplateId) {
    try {
      const response = await axios.post(
        LOOPS_API_URL,
        {
          transactionalId: loopsTemplateId,
          email: invitation.email,
          dataVariables: {
            inviteName: inviterName,
            inviterName,
            familyName,
            invitationLink,
            role: invitation.role,
            expiresAt: expiresDate,
          },
        },
        {
          timeout: 10000,
          headers: {
            Authorization: `Bearer ${loopsApiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data?.success) {
        return { sent: true, provider: 'loops' };
      }

      const errMsg =
        typeof response.data?.message === 'string'
          ? response.data.message
          : typeof response.data?.error === 'string'
          ? response.data.error
          : 'Loops rejected the invitation email';
      console.error('Loops invitation email failed:', errMsg);
      return { sent: false, provider: 'loops', error: errMsg };
    } catch (error: any) {
      const status = error?.response?.status;
      const errMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Unknown error';
      console.error('Error sending Loops invitation email:', { status, message: errMsg });
      return { sent: false, provider: 'loops', error: String(errMsg) };
    }
  }

  return {
    sent: false,
    provider: 'none',
    error: 'RESEND_API_KEY is not configured on the server yet.',
  };
}
