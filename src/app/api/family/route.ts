import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

// Get all family groups for the current user
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { data: memberData, error: memberError } = await supabaseClient
      .from('family_members')
      .select('family_id')
      .eq('user_id', user.id)
      .limit(20);

    if (memberError) {
      console.error('Error fetching family memberships:', memberError);
      return NextResponse.json({ error: 'Failed to fetch family groups' }, { status: 500 });
    }

    const familyIds = (memberData || []).map((member) => member.family_id).filter(Boolean);
    if (familyIds.length === 0) {
      return NextResponse.json([]);
    }

    const { data: familyGroups, error: familyError } = await supabaseClient
      .from('family_groups')
      .select('*')
      .in('id', familyIds)
      .limit(20);

    if (familyError) {
      console.error('Error fetching family groups:', familyError);
      return NextResponse.json({ error: 'Failed to fetch family groups' }, { status: 500 });
    }

    return NextResponse.json(familyGroups || []);
  } catch (error) {
    console.error('Unexpected error in family GET route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Create a new family group
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!name || name.length > 100) {
      return NextResponse.json(
        { error: 'Valid family name (1-100 characters) is required' },
        { status: 400 }
      );
    }

    const { data: familyGroup, error: createError } = await supabaseClient
      .from('family_groups')
      .insert([{ name, created_by: user.id }])
      .select()
      .single();

    if (createError || !familyGroup) {
      console.error('Error creating family group:', createError);
      return NextResponse.json({ error: 'Failed to create family group' }, { status: 500 });
    }

    const { error: memberError } = await supabaseClient
      .from('family_members')
      .insert([
        {
          family_id: familyGroup.id,
          user_id: user.id,
          role: 'admin',
        },
      ]);

    if (memberError) {
      console.error('Error adding creator as member:', memberError);
      await supabaseClient.from('family_groups').delete().eq('id', familyGroup.id);
      return NextResponse.json({ error: 'Failed to create family group' }, { status: 500 });
    }

    return NextResponse.json(familyGroup);
  } catch (error) {
    console.error('Unexpected error in family POST route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Update a family group (admin only)
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const id = body?.id;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!isValidUuid(id) || !name || name.length > 100) {
      return NextResponse.json(
        { error: 'Valid family ID and name are required' },
        { status: 400 }
      );
    }

    const { data: member } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', id)
      .eq('user_id', user.id)
      .single();

    if (!member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden - Family admin access required' },
        { status: 403 }
      );
    }

    const { data: familyGroup, error: updateError } = await supabaseClient
      .from('family_groups')
      .update({ name })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating family group:', updateError);
      return NextResponse.json({ error: 'Failed to update family group' }, { status: 500 });
    }

    return NextResponse.json(familyGroup);
  } catch (error) {
    console.error('Unexpected error in family PUT route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Delete a family group (admin only)
export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Valid family ID is required' }, { status: 400 });
    }

    const { data: member } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', id)
      .eq('user_id', user.id)
      .single();

    if (!member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden - Family admin access required' },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabaseClient
      .from('family_groups')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting family group:', deleteError);
      return NextResponse.json({ error: 'Failed to delete family group' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in family DELETE route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
