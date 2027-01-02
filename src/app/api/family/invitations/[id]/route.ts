import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  createAuthedSupabaseClient,
  extractBearerToken,
  getSupabaseConfig,
  isValidUuid,
} from '@/lib/serverSecurity';
import {
  generateInvitationLink,
  sendFamilyInvitationEmail,
} from '@/lib/emailService';

function getRequestSupabase(request: NextRequest) {
  const token = extractBearerToken(request);
  if (token) {
    return createAuthedSupabaseClient(token);
  }
  return createRouteHandlerClient({ cookies });
}

/**
 * Server-only admin client used ONLY after verifying the caller's Supabase Auth JWT,
 * allowing single-use 128-bit UUIDv4 invitation links to be accepted even when the
 * recipient signs in with a different email alias (e.g. Google Sign-In).
 */
function getOptionalAdminClient(): SupabaseClient | null {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey) return null;
  const { url } = getSupabaseConfig();
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET(request: NextRequest) {
  const pathParts = request.nextUrl.pathname.split('/');
  const invitationId = pathParts[pathParts.length - 1];

  if (!isValidUuid(invitationId)) {
    return NextResponse.json({ error: 'Invalid invitation ID' }, { status: 400 });
  }

  try {
    const userSupabase = getRequestSupabase(request);

    const {
      data: { user },
      error: userError,
    } = await userSupabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: 'Please sign in to view this invitation', requiresAuth: true },
        { status: 401 }
      );
    }

    const db = getOptionalAdminClient() || userSupabase;

    const { data: invitation, error: invitationError } = await db
      .from('family_invitations')
      .select('*, family:family_id(name)')
      .eq('id', invitationId)
      .single();

    if (invitationError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    const now = new Date();
    const expiresAt = new Date(invitation.expires_at);
    if (now > expiresAt) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 });
    }

    // Check if the authenticated user is already a member of this family group
    const { data: existingMembership } = await db
      .from('family_members')
      .select('id, role')
      .eq('family_id', invitation.family_id)
      .eq('user_id', user.id)
      .maybeSingle();

    const isExactEmailMatch =
      Boolean(user.email) &&
      invitation.email?.toLowerCase() === user.email?.toLowerCase();

    let inviterName = 'A family admin';
    const inviterUserId = invitation.invited_by || invitation.inviter_id;
    if (inviterUserId) {
      const { data: inviterProfile } = await db
        .from('profiles')
        .select('name')
        .eq('id', inviterUserId)
        .maybeSingle();
      if (inviterProfile?.name) {
        inviterName = inviterProfile.name;
      }
    }

    return NextResponse.json({
      id: invitation.id,
      // Only return invited email PII when it matches the signed-in user or an existing family member
      email: isExactEmailMatch || existingMembership ? invitation.email : undefined,
      emailMatchesAccount: isExactEmailMatch,
      alreadyMember: Boolean(existingMembership),
      role: invitation.role,
      status: invitation.status,
      familyId: invitation.family_id,
      familyName: invitation.family?.name || 'Family Group',
      inviterName,
      expiresAt: invitation.expires_at,
      createdAt: invitation.created_at,
    });
  } catch (error) {
    console.error('Error fetching invitation:', error);
    return NextResponse.json({ error: 'Failed to fetch invitation' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const pathParts = request.nextUrl.pathname.split('/');
  const invitationId = pathParts[pathParts.length - 1];

  if (!isValidUuid(invitationId)) {
    return NextResponse.json({ error: 'Invalid invitation ID' }, { status: 400 });
  }

  try {
    const { action } = await request.json();
    if (action !== 'accept' && action !== 'reject') {
      return NextResponse.json(
        { error: 'Invalid action. Must be "accept" or "reject"' },
        { status: 400 }
      );
    }

    const userSupabase = getRequestSupabase(request);
    const {
      data: { user },
      error: userError,
    } = await userSupabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminClient = getOptionalAdminClient();
    const db = adminClient || userSupabase;

    const { data: invitation, error: invitationError } = await db
      .from('family_invitations')
      .select('*')
      .eq('id', invitationId)
      .single();

    if (invitationError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    const now = new Date();
    const expiresAt = new Date(invitation.expires_at);
    if (now > expiresAt) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 });
    }

    if (invitation.status !== 'pending') {
      return NextResponse.json(
        { error: `Invitation has already been ${invitation.status}` },
        { status: 400 }
      );
    }

    // Check if the caller is already in this family group
    const { data: existingMember } = await db
      .from('family_members')
      .select('id')
      .eq('family_id', invitation.family_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingMember) {
      return NextResponse.json({
        message: 'You are already a member of this family group',
        familyId: invitation.family_id,
        alreadyMember: true,
      });
    }

    if (action === 'accept') {
      // Atomically claim the single-use pending invitation first to prevent race/reuse
      const { data: claimed, error: claimError } = await db
        .from('family_invitations')
        .update({ status: 'accepted' })
        .eq('id', invitationId)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (claimError || !claimed) {
        console.error('Error claiming invitation:', claimError);
        return NextResponse.json(
          { error: 'Invitation has already been used or could not be accepted.' },
          { status: 409 }
        );
      }

      // Insert caller into family_members (with schema fallback if email column isn't present)
      const invitedBy = invitation.invited_by || invitation.inviter_id || null;
      let { error: memberError } = await db.from('family_members').insert({
        family_id: invitation.family_id,
        user_id: user.id,
        email: user.email?.toLowerCase() || invitation.email,
        role: invitation.role,
        invited_by: invitedBy,
      });

      if (memberError && String(memberError.message || '').includes('email')) {
        const retry = await db.from('family_members').insert({
          family_id: invitation.family_id,
          user_id: user.id,
          role: invitation.role,
          invited_by: invitedBy,
        });
        memberError = retry.error;
      }

      if (memberError && memberError.code !== '23505') {
        console.error('Error adding member to family group:', memberError);
        // Roll back invitation status back to pending so the link still works
        await db
          .from('family_invitations')
          .update({ status: 'pending' })
          .eq('id', invitationId);
        return NextResponse.json(
          { error: 'Failed to join family group. Please try again.' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        message: 'Invitation accepted successfully',
        familyId: invitation.family_id,
      });
    } else {
      const { error: updateError } = await db
        .from('family_invitations')
        .update({ status: 'rejected' })
        .eq('id', invitationId)
        .eq('status', 'pending');

      if (updateError) {
        console.error('Error rejecting invitation:', updateError);
        return NextResponse.json({ error: 'Failed to reject invitation' }, { status: 500 });
      }

      return NextResponse.json({
        message: 'Invitation rejected successfully',
      });
    }
  } catch (error) {
    console.error('Error processing invitation:', error);
    return NextResponse.json({ error: 'Failed to process invitation' }, { status: 500 });
  }
}

// Resend invitation email (family admin only)
export async function POST(request: NextRequest) {
  const pathParts = request.nextUrl.pathname.split('/');
  const invitationId = pathParts[pathParts.length - 1];

  if (!isValidUuid(invitationId)) {
    return NextResponse.json({ error: 'Invalid invitation ID' }, { status: 400 });
  }

  try {
    const supabase = getRequestSupabase(request);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: invitation, error: inviteError } = await supabase
      .from('family_invitations')
      .select('*, family:family_id(name)')
      .eq('id', invitationId)
      .single();

    if (inviteError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    if (invitation.status !== 'pending') {
      return NextResponse.json(
        { error: 'Only pending invitations can be resent' },
        { status: 400 }
      );
    }

    const { data: member } = await supabase
      .from('family_members')
      .select('role')
      .eq('family_id', invitation.family_id)
      .eq('user_id', user.id)
      .single();

    if (!member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can resend invitations' },
        { status: 403 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .maybeSingle();

    const inviterName = profile?.name || user.email || 'A family member';
    const familyName = invitation.family?.name || 'Family Group';
    const origin = request.nextUrl.origin;
    const invitationLink = generateInvitationLink(invitation.id, origin);

    const emailResult = await sendFamilyInvitationEmail(
      invitation,
      familyName,
      inviterName,
      origin,
      { isResend: true }
    );

    return NextResponse.json({
      emailSent: emailResult.sent,
      emailProvider: emailResult.provider,
      emailId: emailResult.emailId,
      emailError: emailResult.error,
      invitationLink,
    });
  } catch (error) {
    console.error('Error resending invitation:', error);
    return NextResponse.json({ error: 'Failed to resend invitation' }, { status: 500 });
  }
}
