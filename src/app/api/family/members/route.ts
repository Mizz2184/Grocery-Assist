import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

// GET family members for a specific family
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
      return NextResponse.json({ error: 'Valid family ID is required' }, { status: 400 });
    }

    // Verify caller is a member of this family group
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

    const { data: membersData, error: membersError } = await supabaseClient
      .from('family_members')
      .select('id, family_id, user_id, role, joined_at, invited_by, email')
      .eq('family_id', familyId);

    if (membersError) {
      console.error('Error fetching family members:', membersError);
      return NextResponse.json({ error: 'Failed to fetch family members' }, { status: 500 });
    }

    const members = membersData || [];
    const userIds = members.map((m) => m.user_id).filter(Boolean);

    const profileMap = new Map<string, { id: string; name: string | null; avatar_url: string | null }>();
    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabaseClient
        .from('profiles')
        .select('id, name, avatar_url')
        .in('id', userIds);

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
      } else {
        profiles?.forEach((profile) => {
          profileMap.set(profile.id, profile);
        });
      }
    }

    const transformedMembers = members.map((m) => ({
      ...m,
      profile: profileMap.get(m.user_id) || { name: null, avatar_url: null },
    }));

    return NextResponse.json(transformedMembers);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/members:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Update a family member's role (family admins only)
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const { familyId, userId, role } = body;

    if (!isValidUuid(familyId) || !isValidUuid(userId) || !role) {
      return NextResponse.json(
        { error: 'Valid family ID, user ID, and role are required' },
        { status: 400 }
      );
    }

    if (!['admin', 'editor', 'viewer'].includes(role)) {
      return NextResponse.json(
        { error: 'Invalid role. Must be admin, editor, or viewer' },
        { status: 400 }
      );
    }

    // Require caller to be an admin of this family group
    const { data: callerMembership, error: callerError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', familyId)
      .eq('user_id', user.id)
      .single();

    if (callerError || !callerMembership || callerMembership.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden - Family admin access required' },
        { status: 403 }
      );
    }

    const { data: updatedMember, error: updateError } = await supabaseClient
      .from('family_members')
      .update({
        role,
        updated_at: new Date().toISOString(),
        updated_by: user.id,
      })
      .eq('family_id', familyId)
      .eq('user_id', userId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating family member:', updateError);
      return NextResponse.json({ error: 'Failed to update family member' }, { status: 500 });
    }

    return NextResponse.json(updatedMember);
  } catch (error) {
    console.error('Unexpected error in PUT /api/family/members:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Remove a member from a family (family admins or self-removal only)
export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get('familyId');
    const userId = searchParams.get('userId');

    if (!isValidUuid(familyId) || !isValidUuid(userId)) {
      return NextResponse.json(
        { error: 'Valid family ID and user ID are required' },
        { status: 400 }
      );
    }

    const isSelfRemoval = userId === user.id;
    if (!isSelfRemoval) {
      const { data: callerMembership, error: callerError } = await supabaseClient
        .from('family_members')
        .select('role')
        .eq('family_id', familyId)
        .eq('user_id', user.id)
        .single();

      if (callerError || !callerMembership || callerMembership.role !== 'admin') {
        return NextResponse.json(
          { error: 'Forbidden - Only family admins can remove other members' },
          { status: 403 }
        );
      }
    }

    const { error: deleteError } = await supabaseClient
      .from('family_members')
      .delete()
      .eq('family_id', familyId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Error removing family member:', deleteError);
      return NextResponse.json({ error: 'Failed to remove family member' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/family/members:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
