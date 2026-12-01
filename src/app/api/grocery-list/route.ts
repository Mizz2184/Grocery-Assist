import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createClient } from '@supabase/supabase-js';

const cache = new Map<string, { data: any; timestamp: number }>();
const cacheTTL = 10 * 1000;

function createAuthedClient(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rcmuzstcirbulftnbcth.supabase.co';
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjbXV6c3RjaXJidWxmdG5iY3RoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDA4ODMxMTUsImV4cCI6MjA1NjQ1OTExNX0.0pg6_Qfawu96RnUft9kEQdqPrLvJk5OQ414jKNF0_Kc';

  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing or invalid authorization header' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    const supabaseClient = createAuthedClient(token);

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = Date.now();
    const cacheKey = `grocery_list_${user.id}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData && cachedData.timestamp > now - cacheTTL) {
      return NextResponse.json({ data: cachedData.data || [] });
    }

    const { data, error } = await supabaseClient
      .from('grocery_list')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error fetching grocery list:', error);
      return NextResponse.json({ error: 'Failed to fetch grocery list' }, { status: 500 });
    }

    cache.set(cacheKey, { data, timestamp: now });
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Grocery list API error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing or invalid authorization header' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    const supabaseClient = createAuthedClient(token);

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = uuidv4();

    const item = {
      id,
      user_id: user.id,
      name: body.name || 'Unknown Product',
      brand: body.brand || '',
      description: body.description || '',
      price: typeof body.price === 'number' ? body.price : 0,
      imageUrl: body.imageUrl || '',
      store: body.store || '',
      url: body.url || '',
      created_at: new Date().toISOString(),
    };

    const { error } = await supabaseClient.from('grocery_list').insert(item);

    if (error) {
      console.error('Error adding item to grocery list:', error);
      return NextResponse.json({ error: 'Failed to add item to grocery list' }, { status: 500 });
    }

    cache.delete(`grocery_list_${user.id}`);
    return NextResponse.json({ id, success: true });
  } catch (error) {
    console.error('Error adding to grocery list:', error);
    return NextResponse.json({ error: 'Failed to add item to grocery list' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    const supabaseClient = createAuthedClient(token);

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized: Invalid token' }, { status: 401 });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Item ID is required' }, { status: 400 });
    }

    const { error } = await supabaseClient
      .from('grocery_list')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      console.error('Error removing item from grocery list:', error);
      return NextResponse.json({ error: 'Failed to remove item from grocery list' }, { status: 500 });
    }

    cache.delete(`grocery_list_${user.id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing from grocery list:', error);
    return NextResponse.json({ error: 'Failed to remove item from grocery list' }, { status: 500 });
  }
}
