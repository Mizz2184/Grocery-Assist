import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  createAuthedSupabaseClient,
  extractBearerToken,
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

export async function GET(request: NextRequest) {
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
      return NextResponse.json(
        { error: 'Please sign in to view this invitation', requiresAuth: true },
        { status: 401 }
      );
    }

    const { data: invitation, error: invitationError } = await supabase
      .from('family_invitations')
      .select('*, family:family_id(name)')
      .eq('id', invitationId)
      .single();

    if (invitationError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    const isInvitee =
      Boolean(user.email) &&
      invitation.email?.toLowerCase() === user.email?.toLowerCase();

    let isFamilyMember = false;
    if (!isInvitee) {
      const { data: member } = await supabase
        .from('family_members')
        .select('id')
        .eq('family_id', invitation.family_id)
        .eq('user_id', user.id)
        .maybeSingle();
      isFamilyMember = Boolean(member);
    }

    if (!isInvitee && !isFamilyMember) {
      return NextResponse.json(
        { error: 'This invitation was sent to a different email address.' },
        { status: 403 }
      );
    }

    const now = new Date();
    const expiresAt = new Date(invitation.expires_at);
    if (now > expiresAt) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 });
    }

    let inviterName = 'A family admin';
    if (invitation.invited_by) {
      const { data: inviterProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', invitation.invited_by)
        .maybeSingle();
      if (inviterProfile?.name) {
        inviterName = inviterProfile.name;
      }
    }

    return NextResponse.json({
      id: invitation.id,
      email: invitation.email,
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

    const supabase = getRequestSupabase(request);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: invitation, error: invitationError } = await supabase
      .from('family_invitations')
      .select('*')
      .eq('id', invitationId)
      .single();

    if (invitationError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    if (!user.email || invitation.email?.toLowerCase() !== user.email.toLowerCase()) {
      return NextResponse.json(
        { error: 'This invitation was sent to a different email address.' },
        { status: 403 }
      );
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

    if (action === 'accept') {
      // Try atomic RPC first; fall back cleanly to direct insert + update if RPC isn't installed
      const { error: transactionError } = await supabase.rpc('handle_invitation_acceptance', {
        p_invitation_id: invitationId,
        p_user_id: user.id,
      });

      if (transactionError) {
        const { error: memberError } = await supabase
          .from('family_members')
          .insert({
            family_id: invitation.family_id,
            user_id: user.id,
            email: user.email.toLowerCase(),
            role: invitation.role,
            invited_by: invitation.invited_by,
          });

        if (memberError && memberError.code !== '23505') {
          console.error('Error accepting invitation (direct fallback):', memberError);
          return NextResponse.json({ error: 'Failed to accept invitation' }, { status: 500 });
        }

        const { error: statusUpdateError } = await supabase
          .from('family_invitations')
          .update({ status: 'accepted' })
          .eq('id', invitationId);

        if (statusUpdateError) {
          console.error('Error updating invitation status:', statusUpdateError);
        }
      }

      return NextResponse.json({
        message: 'Invitation accepted successfully',
        familyId: invitation.family_id,
      });
    } else {
      const { error: updateError } = await supabase
        .from('family_invitations')
        .update({ status: 'rejected' })
        .eq('id', invitationId);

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
