import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { sendFamilyInvitationEmail } from '@/lib/emailService';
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
    console.log('Received invitation request');
    
    // Get request body
    const { familyId, email, role } = await request.json();
    
    console.log('Request body:', { familyId, email, role });
    
    // Validate required fields
    if (!familyId || !email || !role) {
      console.error('Missing required fields:', { familyId, email, role });
      return NextResponse.json(
        { error: 'Missing required fields: familyId, email, role' },
        { status: 400 }
      );
    }
    
    // Validate role
    if (!Object.values(FamilyRole).includes(role as FamilyRole)) {
      console.error('Invalid role:', role);
      return NextResponse.json(
        { error: 'Invalid role. Must be one of: admin, editor, viewer' },
        { status: 400 }
      );
    }
    
    // Try to get the authorization header first
    const bearerToken = extractBearerToken(request);
    const supabaseClient = bearerToken
      ? createAuthedSupabaseClient(bearerToken)
      : createRouteHandlerClient({ cookies });

    // Get the current user
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    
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

    // Check if the user is an admin of the family group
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
    const { data: existingMember, error: existingMemberError } = await supabaseClient
      .from('family_members')
      .select('id')
      .eq('family_id', familyId)
      .eq('email', normalizedEmail)
      .maybeSingle();
    
    if (existingMemberError) {
      console.error('Error checking existing member:', existingMemberError);
    }
    
    if (existingMember) {
      return NextResponse.json(
        { error: 'This user is already a member of the family group' },
        { status: 400 }
      );
    }
    
    // Check if there's already a pending invitation for this email
    const { data: existingInvitation, error: existingInvitationError } = await supabaseClient
      .from('family_invitations')
      .select('id, status')
      .eq('family_id', familyId)
      .eq('email', normalizedEmail)
      .eq('status', 'pending')
      .maybeSingle();
    
    if (existingInvitationError) {
      console.error('Error checking existing invitation:', existingInvitationError);
    }
    
    if (existingInvitation) {
      return NextResponse.json(
        { error: 'There is already a pending invitation for this email' },
        { status: 400 }
      );
    }
    
    // Get the user's profile for the email
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .single();
    
    const inviterName = profile?.name || user.email || 'A family member';
    
    // Get the family name
    const { data: family, error: familyError } = await supabaseClient
      .from('family_groups')
      .select('name')
      .eq('id', familyId)
      .single();
    
    if (familyError) {
      console.error('Error fetching family:', familyError);
      return NextResponse.json(
        { error: 'Failed to fetch family details' },
        { status: 500 }
      );
    }
    
    if (!family) {
      return NextResponse.json(
        { error: 'Family group not found' },
        { status: 404 }
      );
    }
    
    // Create a new invitation
    const invitationId = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days
    
    const { data: invitation, error: invitationError } = await supabaseClient
      .from('family_invitations')
      .insert({
        id: invitationId,
        family_id: familyId,
        email: normalizedEmail,
        role,
        status: 'pending',
        invited_by: user.id,
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single();
    
    if (invitationError) {
      console.error('Error creating invitation:', invitationError);
      return NextResponse.json(
        { error: 'Failed to create invitation' },
        { status: 500 }
      );
    }
    
    // Send email notification
    try {
      console.log('Attempting to send invitation email to:', email);
      
      const emailSent = await sendFamilyInvitationEmail(
        invitation,
        family.name,
        inviterName
      );
      
      console.log('Email sending result:', emailSent);
      
      if (!emailSent) {
        console.warn(`Warning: Failed to send invitation email to ${email}`);
        // Continue even if email fails - the invitation is still created
      } else {
        console.log(`Successfully sent invitation email to ${email}`);
      }
    } catch (emailError) {
      console.error('Error sending invitation email:', emailError);
      // Continue even if email fails - the invitation is still created
    }
    
    console.log('Invitation created successfully:', invitation);
    
    return NextResponse.json({
      message: 'Invitation created successfully',
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expires_at
      }
    });
  } catch (error: any) {
    console.error('Error creating invitation:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}

// Get invitations for a family group
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get('familyId');

    if (!isValidUuid(familyId)) {
      return NextResponse.json(
        { error: 'Valid family group ID is required' },
        { status: 400 }
      );
    }

    // Check if user is a member of the family group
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

    // Get all pending invitations for the family group
    const { data: invitations, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*')
      .eq('family_id', familyId)
      .eq('status', 'pending');

    if (inviteError) {
      console.error('Error fetching invitations:', inviteError);
      return NextResponse.json(
        { error: 'Failed to fetch invitations' },
        { status: 500 }
      );
    }

    return NextResponse.json(invitations || []);
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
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

    // Get the current user's ID and email
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user || !user.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Get the invitation matching the authenticated user's email
    const { data: invitation, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*')
      .eq('id', invitationId)
      .eq('email', user.email.toLowerCase())
      .eq('status', 'pending')
      .single();

    if (inviteError || !invitation) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation' },
        { status: 404 }
      );
    }

    if (invitation.expires_at && new Date() > new Date(invitation.expires_at)) {
      return NextResponse.json(
        { error: 'Invitation has expired' },
        { status: 410 }
      );
    }

    if (action === 'accept') {
      // Add user as a family member
      const { error: memberError } = await supabaseClient
        .from('family_members')
        .insert({
          family_id: invitation.family_id,
          user_id: user.id,
          email: user.email.toLowerCase(),
          role: invitation.role,
          invited_by: invitation.invited_by,
        });

      if (memberError) {
        console.error('Error adding family member:', memberError);
        return NextResponse.json(
          { error: 'Failed to add family member' },
          { status: 500 }
        );
      }
    }

    // Update invitation status
    const { error: updateError } = await supabaseClient
      .from('family_invitations')
      .update({
        status: action === 'accept' ? 'accepted' : 'rejected',
        responded_at: new Date().toISOString()
      })
      .eq('id', invitationId);

    if (updateError) {
      console.error('Error updating invitation:', updateError);
      return NextResponse.json(
        { error: 'Failed to update invitation' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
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

    // Get the current user's ID
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Get the invitation and check if user is admin of the family group
    const { data: invitation, error: inviteError } = await supabaseClient
      .from('family_invitations')
      .select('*, family:family_id(id)')
      .eq('id', invitationId)
      .single();

    if (inviteError || !invitation) {
      return NextResponse.json(
        { error: 'Invitation not found' },
        { status: 404 }
      );
    }

    // Check if user is an admin of the family group
    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', invitation.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError) {
      console.error('Error checking member role:', memberError);
      return NextResponse.json(
        { error: 'Failed to verify permissions' },
        { status: 500 }
      );
    }

    if (!member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only family admins can cancel invitations' },
        { status: 403 }
      );
    }

    // Delete the invitation
    const { error: deleteError } = await supabaseClient
      .from('family_invitations')
      .delete()
      .eq('id', invitationId);

    if (deleteError) {
      console.error('Error deleting invitation:', deleteError);
      return NextResponse.json(
        { error: 'Failed to delete invitation' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
} 