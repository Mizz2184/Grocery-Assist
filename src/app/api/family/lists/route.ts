import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

// Create a new shared grocery list
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const familyId = body?.familyId;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!isValidUuid(familyId) || !name || name.length > 100) {
      return NextResponse.json(
        { error: 'Valid family ID and list name are required' },
        { status: 400 }
      );
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', familyId)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member || member.role === 'viewer') {
      return NextResponse.json(
        { error: 'Forbidden - Editor or admin access required' },
        { status: 403 }
      );
    }

    const { data: list, error: listError } = await supabaseClient
      .from('shared_grocery_lists')
      .insert({
        id: uuidv4(),
        family_id: familyId,
        name,
        created_by: user.id,
      })
      .select()
      .single();

    if (listError) {
      console.error('Error creating shared list:', listError);
      return NextResponse.json({ error: 'Failed to create shared list' }, { status: 500 });
    }

    await supabaseClient.from('list_activity_log').insert({
      list_id: list.id,
      user_id: user.id,
      action: 'created',
      details: `Created shared list "${name}"`,
    });

    return NextResponse.json(list);
  } catch (error) {
    console.error('Unexpected error in POST /api/family/lists:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Get shared grocery lists for a family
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
      return NextResponse.json({ error: 'Valid family group ID is required' }, { status: 400 });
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

    const { data: lists, error: listError } = await supabaseClient
      .from('shared_grocery_lists')
      .select('*, items:shared_list_items(*)')
      .eq('family_id', familyId)
      .order('created_at', { ascending: false });

    if (listError) {
      console.error('Error fetching shared lists:', listError);
      return NextResponse.json({ error: 'Failed to fetch shared lists' }, { status: 500 });
    }

    return NextResponse.json(lists || []);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/lists:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Update a shared grocery list
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const listId = body?.listId;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!isValidUuid(listId) || !name || name.length > 100) {
      return NextResponse.json(
        { error: 'Valid list ID and name are required' },
        { status: 400 }
      );
    }

    const { data: list, error: listError } = await supabaseClient
      .from('shared_grocery_lists')
      .select('family_id')
      .eq('id', listId)
      .single();

    if (listError || !list) {
      return NextResponse.json({ error: 'Invalid list' }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', list.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member || member.role === 'viewer') {
      return NextResponse.json(
        { error: 'Forbidden - Editor or admin access required' },
        { status: 403 }
      );
    }

    const { data: updatedList, error: updateError } = await supabaseClient
      .from('shared_grocery_lists')
      .update({
        name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', listId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating shared list:', updateError);
      return NextResponse.json({ error: 'Failed to update shared list' }, { status: 500 });
    }

    await supabaseClient.from('list_activity_log').insert({
      list_id: listId,
      user_id: user.id,
      action: 'updated',
      details: `Updated shared list name to "${name}"`,
    });

    return NextResponse.json(updatedList);
  } catch (error) {
    console.error('Unexpected error in PUT /api/family/lists:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Delete a shared grocery list
export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const listId = searchParams.get('id');

    if (!isValidUuid(listId)) {
      return NextResponse.json({ error: 'Valid list ID is required' }, { status: 400 });
    }

    const { data: list, error: listError } = await supabaseClient
      .from('shared_grocery_lists')
      .select('family_id, name')
      .eq('id', listId)
      .single();

    if (listError || !list) {
      return NextResponse.json({ error: 'Invalid list' }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', list.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member || member.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabaseClient
      .from('shared_grocery_lists')
      .delete()
      .eq('id', listId);

    if (deleteError) {
      console.error('Error deleting shared list:', deleteError);
      return NextResponse.json({ error: 'Failed to delete shared list' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/family/lists:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
