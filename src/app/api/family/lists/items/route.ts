import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

// Add an item to a shared grocery list
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const { listId, productId, quantity = 1, notes = '' } = body;

    if (!isValidUuid(listId) || !isValidUuid(productId)) {
      return NextResponse.json(
        { error: 'Valid list ID and product ID are required' },
        { status: 400 }
      );
    }

    const safeQty = Math.min(999, Math.max(1, Number(quantity) || 1));
    const safeNotes = typeof notes === 'string' ? notes.slice(0, 500) : '';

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

    const { data: product, error: productError } = await supabaseClient
      .from('products')
      .select('name')
      .eq('id', productId)
      .single();

    if (productError || !product) {
      return NextResponse.json({ error: 'Invalid product' }, { status: 404 });
    }

    const { data: item, error: itemError } = await supabaseClient
      .from('shared_list_items')
      .insert({
        id: uuidv4(),
        list_id: listId,
        product_id: productId,
        quantity: safeQty,
        notes: safeNotes,
        added_by: user.id,
      })
      .select()
      .single();

    if (itemError) {
      console.error('Error adding item to shared list:', itemError);
      return NextResponse.json({ error: 'Failed to add item to shared list' }, { status: 500 });
    }

    await supabaseClient.from('list_activity_log').insert({
      list_id: listId,
      user_id: user.id,
      action: 'added_item',
      details: `Added ${safeQty}x "${product.name}" to the list`,
    });

    return NextResponse.json(item);
  } catch (error) {
    console.error('Unexpected error in POST /api/family/lists/items:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Get items from a shared grocery list
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const listId = searchParams.get('listId');

    if (!isValidUuid(listId)) {
      return NextResponse.json({ error: 'Valid list ID is required' }, { status: 400 });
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

    if (memberError || !member) {
      return NextResponse.json(
        { error: 'Forbidden - Family member access required' },
        { status: 403 }
      );
    }

    const { data: items, error: itemsError } = await supabaseClient
      .from('shared_list_items')
      .select('*, product:products(*), added_by_user:profiles!added_by(name)')
      .eq('list_id', listId)
      .order('created_at', { ascending: true });

    if (itemsError) {
      console.error('Error fetching shared list items:', itemsError);
      return NextResponse.json({ error: 'Failed to fetch shared list items' }, { status: 500 });
    }

    return NextResponse.json(items || []);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/lists/items:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Update an item in a shared grocery list
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const body = await request.json();
    const { itemId, quantity, notes = '' } = body;

    if (!isValidUuid(itemId)) {
      return NextResponse.json({ error: 'Valid item ID is required' }, { status: 400 });
    }

    const safeQty = Math.min(999, Math.max(1, Number(quantity) || 1));
    const safeNotes = typeof notes === 'string' ? notes.slice(0, 500) : '';

    const { data: item, error: itemError } = await supabaseClient
      .from('shared_list_items')
      .select('*, list:shared_grocery_lists!inner(family_id), product:products!inner(name)')
      .eq('id', itemId)
      .single();

    if (itemError || !item) {
      return NextResponse.json({ error: 'Invalid item' }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', item.list.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member || member.role === 'viewer') {
      return NextResponse.json(
        { error: 'Forbidden - Editor or admin access required' },
        { status: 403 }
      );
    }

    const { data: updatedItem, error: updateError } = await supabaseClient
      .from('shared_list_items')
      .update({
        quantity: safeQty,
        notes: safeNotes,
        updated_at: new Date().toISOString(),
        updated_by: user.id,
      })
      .eq('id', itemId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating shared list item:', updateError);
      return NextResponse.json({ error: 'Failed to update shared list item' }, { status: 500 });
    }

    await supabaseClient.from('list_activity_log').insert({
      list_id: item.list_id,
      user_id: user.id,
      action: 'updated_item',
      details: `Updated "${item.product.name}" quantity to ${safeQty}`,
    });

    return NextResponse.json(updatedItem);
  } catch (error) {
    console.error('Unexpected error in PUT /api/family/lists/items:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Remove an item from a shared grocery list
export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get('id');

    if (!isValidUuid(itemId)) {
      return NextResponse.json({ error: 'Valid item ID is required' }, { status: 400 });
    }

    const { data: item, error: itemError } = await supabaseClient
      .from('shared_list_items')
      .select('*, list:shared_grocery_lists!inner(family_id), product:products!inner(name)')
      .eq('id', itemId)
      .single();

    if (itemError || !item) {
      return NextResponse.json({ error: 'Invalid item' }, { status: 404 });
    }

    const { data: member, error: memberError } = await supabaseClient
      .from('family_members')
      .select('role')
      .eq('family_id', item.list.family_id)
      .eq('user_id', user.id)
      .single();

    if (memberError || !member || member.role === 'viewer') {
      return NextResponse.json(
        { error: 'Forbidden - Editor or admin access required' },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabaseClient
      .from('shared_list_items')
      .delete()
      .eq('id', itemId);

    if (deleteError) {
      console.error('Error removing shared list item:', deleteError);
      return NextResponse.json({ error: 'Failed to remove shared list item' }, { status: 500 });
    }

    await supabaseClient.from('list_activity_log').insert({
      list_id: item.list_id,
      user_id: user.id,
      action: 'removed_item',
      details: `Removed "${item.product.name}" from the list`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/family/lists/items:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
