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
const ALLOWED_PRODUCTION_ORIGINS = new Set([
  'https://shop-assist.vercel.app',
  'https://shopassist.paynecomputervision.com',
]);

/**
 * Turn an email fallback like "john.doe@gmail.com" into a friendly name ("John Doe")
 * so raw email addresses never appear in the Subject line (a common spam-filter trigger).
 */
function formatInviterDisplayName(rawName: string): string {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return 'A family member';
  if (!trimmed.includes('@')) return trimmed;
  const localPart = trimmed.split('@')[0] || '';
  const cleaned = localPart
    .replace(/[._+-]+/g, ' ')
    .replace(/\d+$/g, '')
    .trim();
  if (cleaned.length < 2) return 'A family member';
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Generate an invitation link.
 * Prefers NEXT_PUBLIC_APP_URL, then recognized production custom domains
 * (e.g. https://shopassist.paynecomputervision.com), falling back to
 * https://shop-assist.vercel.app so Vercel preview URLs are never emailed.
 */
export function generateInvitationLink(invitationId: string, origin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const normalizedOrigin = origin?.replace(/\/+$/, '');
  const isLocalDev =
    normalizedOrigin &&
    (normalizedOrigin.startsWith('http://localhost:') ||
      normalizedOrigin.startsWith('http://127.0.0.1:'));
  const isAllowedProd =
    normalizedOrigin && ALLOWED_PRODUCTION_ORIGINS.has(normalizedOrigin);

  const rawBase =
    configured ||
    (isAllowedProd ? normalizedOrigin : isLocalDev ? normalizedOrigin : PRODUCTION_APP_URL);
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
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invitation to join ${family} on Shop Assist</title>
</head>
<body style="margin:0;padding:24px 16px;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1a1d1e;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${inviter} invited you to join the ${family} shared grocery list on Shop Assist.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
    <tr>
      <td style="background:#165b33;padding:22px 28px;color:#ffffff;">
        <div style="font-size:13px;font-weight:600;opacity:0.9;">Shop Assist</div>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;font-weight:700;color:#ffffff;">Join ${family}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1a1d1e;">
          Hi,
        </p>
        <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#374151;">
          <strong>${inviter}</strong> invited you to join the <strong>${family}</strong> family group on Shop Assist as an <strong>${role}</strong>. Once you accept, you can view and share grocery lists together.
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;">
          <tr>
            <td style="border-radius:12px;background:#165b33;">
              <a href="${link}" style="display:inline-block;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:12px;">
                Accept invitation
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#5b636b;">
          If the button does not work, copy and open this link:
        </p>
        <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;">
          <a href="${link}" style="color:#165b33;text-decoration:underline;">${link}</a>
        </p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
          This invitation expires on ${expires}. If you were not expecting this invitation, you can ignore this email.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.5;color:#6b7280;">
        Sent by Shop Assist &middot; Payne Computer Vision<br />
        Questions? Reply to this email or contact <a href="mailto:work@paynecomputervision.com" style="color:#165b33;text-decoration:none;">work@paynecomputervision.com</a>.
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
    'Hi,',
    '',
    `${params.inviterName} invited you to join the "${params.familyName}" family group on Shop Assist as an ${params.role}.`,
    'Once you accept, you can view and share grocery lists together.',
    '',
    `Accept your invitation: ${params.invitationLink}`,
    '',
    `This invitation expires on ${params.expiresDate}. If you were not expecting this email, you can ignore it.`,
    '',
    'Shop Assist - Payne Computer Vision',
    'Support: work@paynecomputervision.com',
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
  const safeInviterName = formatInviterDisplayName(inviterName);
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
    const subject = `${safeInviterName} invited you to join ${familyName} on Shop Assist`;
    const html = buildInvitationHtml({
      inviterName: safeInviterName,
      familyName,
      role: invitation.role,
      invitationLink,
      expiresDate,
    });
    const text = buildInvitationText({
      inviterName: safeInviterName,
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
        headers: {
          'X-Entity-Ref-ID': invitation.id,
        },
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
