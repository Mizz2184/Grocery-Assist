import { FamilyInvitation } from '@/types/family';
import axios from 'axios';

export interface EmailDeliveryResult {
  sent: boolean;
  provider: 'resend' | 'loops' | 'none';
  error?: string;
}

const LOOPS_API_URL = 'https://app.loops.so/api/v1/transactional';
const RESEND_API_URL = 'https://api.resend.com/emails';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generate an invitation link
 */
export function generateInvitationLink(invitationId: string, origin?: string): string {
  const rawBase =
    process.env.NEXT_PUBLIC_APP_URL ||
    origin ||
    'https://shop-assist.vercel.app';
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

/**
 * Send a family invitation email via Resend (preferred) or Loops.so (fallback).
 * Reads env vars at request time so serverless updates take effect immediately.
 */
export async function sendFamilyInvitationEmail(
  invitation: Pick<FamilyInvitation, 'id' | 'email' | 'role' | 'expires_at'>,
  familyName: string,
  inviterName: string,
  origin?: string
): Promise<EmailDeliveryResult> {
  const invitationLink = generateInvitationLink(invitation.id, origin);
  const expiresDate = new Date(invitation.expires_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // 1. Prefer Resend if configured (zero template setup, works immediately)
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const fromAddress =
        process.env.EMAIL_FROM?.trim() || 'Shop Assist <onboarding@resend.dev>';
      const subject = `${inviterName} invited you to join ${familyName} on Shop Assist`;
      const html = buildInvitationHtml({
        inviterName,
        familyName,
        role: invitation.role,
        invitationLink,
        expiresDate,
      });

      const res = await fetch(RESEND_API_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [invitation.email],
          subject,
          html,
        }),
      });

      if (res.ok) {
        return { sent: true, provider: 'resend' };
      }

      const errData = await res.json().catch(() => ({}));
      const errMsg =
        typeof errData?.message === 'string'
          ? errData.message
          : `Resend returned HTTP ${res.status}`;
      console.error('Resend invitation email failed:', { status: res.status, message: errMsg });
      return { sent: false, provider: 'resend', error: errMsg };
    } catch (error: any) {
      console.error('Resend invitation email error:', error?.message || 'Unknown error');
      return {
        sent: false,
        provider: 'resend',
        error: 'Email provider timed out or was unreachable.',
      };
    }
  }

  // 2. Fallback to Loops.so if configured (server-side only; supports legacy env name until renamed)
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
      // Never log request headers (contains Authorization bearer token)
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
    error: 'No email provider configured (set RESEND_API_KEY or LOOPS_API_KEY in Vercel).',
  };
}
