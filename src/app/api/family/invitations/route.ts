import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import {
  generateInvitationLink,
  sendFamilyInvitationEmail,
} from '@/lib/emailService';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { FamilyRole } from '@/types/family';
import {
  createAuthedSupabaseClient,
  extractBearerToken,
  getAuthenticatedSupabase,
  isValidUuid,
} from '@/lib/serverSecurity';

// Create a new invitation
export async function POST(request: NextRequest) {
  try {
    const { familyId, email, role } = await request.json();

    if (!familyId || !email || !role) {
      return NextResponse.json(
        { error: 'Missing required fields: familyId, email, role' },
        { status: 400 }
      );
    }

    if (!Object.values(FamilyRole).includes(role as FamilyRole)) {
      return NextResponse.json(
        { error: 'Invalid role. Must be one of: admin, editor, viewer' },
        { status: 400 }
      );
    }

    const bearerToken = extractBearerToken(request);
    const supabaseClient = bearerToken
      ? createAuthedSupabaseClient(bearerToken)
      : createRouteHandlerClient({ cookies });

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isValidUuid(familyId)) {
      return NextResponse.json({ error: 'Invalid familyId' }, { status: 400 });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    if (user.email && normalizedEmail === user.email.toLowerCase()) {
      return NextResponse.json(
        { error: 'You are already in this family group' },
        { status: 400 }
      );
    }

    // Check if the caller is an admin of the family group
    const { data: membership, error: membershipError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', familyId)
      .eq('user_id', user.id)
      .single();

    if (membershipError) {
      console.error('Membership error:', membershipError);
      return NextResponse.json(
        { error: 'Failed to verify family membership' },
        { status: 500 }
      );
    }

    if (!membership || membership.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can send invitations' },
        { status: 403 }
      );
    }

    // Check if the user is already a member
    const { data: existingMember } = await supabaseClient
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingMember) {
      return NextResponse.json(
        { error: 'This user is already a member of the family group' },
        { status: 400 }
      );
    }

    // Check for any existing invitation for (family_id, email) due to UNIQUE(family_id, email)
    const { data: existingInvitation } = await supabaseClient
      .from('family_invitations')
      .select('id, status, expires_at')
      .eq('family_id', familyId)
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingInvitation) {
      const isPendingAndFresh =
        existingInvitation.status === 'pending' &&
        (!existingInvitation.expires_at || new Date(existingInvitation.expires_at) > new Date());

      if (isPendingAndFresh) {
        return NextResponse.json(
          { error: 'There is already a pending invitation for this email' },
          { status: 400 }
        );
      }

      // Remove stale expired/rejected/accepted row so re-inviting succeeds cleanly
      await supabaseClient
        .from('family_invitations')
        .delete()
        .eq('id', existingInvitation.id);
    }

    // Get the inviter's profile name
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .maybeSingle();

    const inviterName = profile?.name || user.email || 'A family member';

    // Get the family name
    const { data: family, error: familyError } = await supabaseClient
      .from('family_groups')
      .select('name')
      .eq('id', familyId)
      .single();

    if (familyError || !family) {
      return NextResponse.json({ error: 'Family group not found' }, { status: 404 });
    }

    // Create a new invitation
    const invitationId = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    let { data: invitation, error: invitationError } = await supabaseClient
      .from('family_invitations')
      .insert({
        id: invitationId,
        family_id: familyId,
        email: normalizedEmail,
        role,
        status: 'pending',
        invited_by: user.id,
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    // Compatibility fallback if the live table uses inviter_id instead of invited_by
    if (invitationError && String(invitationError.message || '').includes('invited_by')) {
      const retry = await supabaseClient
        .from('family_invitations')
        .insert({
          id: invitationId,
          family_id: familyId,
          email: normalizedEmail,
          role,
          status: 'pending',
          inviter_id: user.id,
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();
      invitation = retry.data;
      invitationError = retry.error;
    }

    if (invitationError || !invitation) {
      console.error('Error creating invitation:', invitationError);
      const code = invitationError?.code;
      const friendlyError =
        code === '23505'
          ? 'An invitation for this email already exists.'
          : code === '42501'
          ? 'Database permission denied creating invitation. Run supabase_security_hardening.sql in Supabase.'
          : 'Failed to create invitation';
      return NextResponse.json(
        { error: friendlyError },
        { status: code === '23505' ? 400 : 500 }
      );
    }

    const origin = request.nextUrl.origin;
    const invitationLink = generateInvitationLink(invitation.id, origin);
    const emailResult = await sendFamilyInvitationEmail(
      invitation,
      family.name,
      inviterName,
      origin
    );

    return NextResponse.json({
      message: emailResult.sent
        ? 'Invitation email sent successfully'
        : 'Invitation created — share the link directly or configure email delivery.',
      emailSent: emailResult.sent,
      emailProvider: emailResult.provider,
      emailError: emailResult.error,
      invitationLink,
      invitation: {
        ...invitation,
        familyName: family.name,
        invitationLink,
        emailSent: emailResult.sent,
        emailProvider: emailResult.provider,
        emailError: emailResult.error,
      },
    });
  } catch (error) {
    console.error('Error creating invitation:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Get invitations for a family group (?familyId=...) OR pending invitations sent to the current user (?mine=true)
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const mine = searchParams.get('mine') === 'true';
    const origin = request.nextUrl.origin;

    if (mine) {
      if (!user.email) {
        return NextResponse.json([]);
      }

      const { data: myInvites, error: myInvitesError } = await supabaseClient
        .from('family_invitations')
        .select('*, family:family_id(name)')
        .ilike('email', user.email.toLowerCase())
        .eq('status', 'pending')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (myInvitesError) {
        console.error('Error fetching incoming invitations:', myInvitesError);
        return NextResponse.json({ error: 'Failed to fetch invitations' }, { status: 500 });
      }

      const formatted = (myInvites || []).map((inv: any) => ({
        ...inv,
        familyName: inv.family?.name || 'Family Group',
        invitationLink: generateInvitationLink(inv.id, origin),
      }));

      return NextResponse.json(formatted);
    }

    const familyId = searchParams.get('familyId');
    if (!isValidUuid(familyId)) {
      return NextResponse.json(
        { error: 'Valid family group ID is required' },
        { status: 400 }
      );
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', familyId)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { error: 'Forbidden - Family member access required' },
        { status: 403 }
      );
    }

    const { data: invitations, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*')
      .eq('family_id', familyId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (inviteError) {
      console.error('Error fetching invitations:', inviteError);
      return NextResponse.json({ error: 'Failed to fetch invitations' }, { status: 500 });
    }

    const formatted = (invitations || []).map((inv: any) => ({
      ...inv,
      invitationLink: generateInvitationLink(inv.id, origin),
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/invitations:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Accept or reject an invitation
export async function PUT(request: NextRequest) {
  try {
    const { invitationId, action } = await request.json();

    if (!isValidUuid(invitationId)) {
      return NextResponse.json(
        { error: 'Valid invitation ID is required' },
        { status: 400 }
      );
    }

    if (!['accept', 'reject'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Must be "accept" or "reject"' },
        { status: 400 }
      );
    }

    const bearerToken = extractBearerToken(request);
    const supabaseClient = bearerToken
      ? createAuthedSupabaseClient(bearerToken)
      : createRouteHandlerClient({ cookies });

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user || !user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: invitation, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*')
      .eq('id', invitationId)
      .ilike('email', user.email.toLowerCase())
      .eq('status', 'pending')
      .single();

    if (inviteError || !invitation) {
      return NextResponse.json({ error: 'Invalid or expired invitation' }, { status: 404 });
    }

    if (invitation.expires_at && new Date() > new Date(invitation.expires_at)) {
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 });
    }

    if (action === 'accept') {
      const { error: memberError } = await supabaseClient
        .from('family_members')
        .insert({
          family_id: invitation.family_id,
          user_id: user.id,
          email: user.email.toLowerCase(),
          role: invitation.role,
          invited_by: invitation.invited_by,
        });

      if (memberError && memberError.code !== '23505') {
        console.error('Error adding family member:', memberError);
        return NextResponse.json({ error: 'Failed to add family member' }, { status: 500 });
      }
    }

    const { error: updateError } = await supabaseClient
      .from('family_invitations')
      .update({
        status: action === 'accept' ? 'accepted' : 'rejected',
      })
      .eq('id', invitationId);

    if (updateError) {
      console.error('Error updating invitation:', updateError);
      return NextResponse.json({ error: 'Failed to update invitation' }, { status: 500 });
    }

    return NextResponse.json({ success: true, familyId: invitation.family_id });
  } catch (error) {
    console.error('Unexpected error in PUT /api/family/invitations:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Cancel an invitation (admin only)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const invitationId = searchParams.get('id');

    if (!isValidUuid(invitationId)) {
      return NextResponse.json(
        { error: 'Valid invitation ID is required' },
        { status: 400 }
      );
    }

    const bearerToken = extractBearerToken(request);
    const supabaseClient = bearerToken
      ? createAuthedSupabaseClient(bearerToken)
      : createRouteHandlerClient({ cookies });

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: invitation, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*, family:family_id(id)')
      .eq('id', invitationId)
      .single();

    if (inviteError || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', invitation.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError) {
      console.error('Error checking member role:', memberError);
      return NextResponse.json({ error: 'Failed to verify permissions' }, { status: 500 });
    }

    if (!member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can cancel invitations' },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabaseClient
      .from('family_invitations')
      .delete()
      .eq('id', invitationId);

    if (deleteError) {
      console.error('Error deleting invitation:', deleteError);
      return NextResponse.json({ error: 'Failed to delete invitation' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/family/invitations:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
