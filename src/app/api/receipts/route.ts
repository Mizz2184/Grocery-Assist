import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createClient } from '@supabase/supabase-js';
import { SavedReceipt } from '@/types/receipt';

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

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || error?.details || '');
  return (
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

async function getAuthedUser(request: NextRequest) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.split(' ')[1];
  const supabaseClient = createAuthedClient(token);
  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error || !user) return null;
  return { user, supabaseClient };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthedUser(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await auth.supabaseClient
      .from('receipts')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ data: [], tableMissing: true });
      }
      console.error('Error fetching receipts:', error);
      return NextResponse.json({ error: 'Failed to fetch receipts' }, { status: 500 });
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Receipts GET error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthedUser(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = body.id || uuidv4();
    const items = Array.isArray(body.items) ? body.items : [];

    const record: SavedReceipt = {
      id,
      user_id: auth.user.id,
      store: body.store || 'Maxi Palí',
      store_id: body.store_id || body.storeId || 'maxipali',
      branch: body.branch || '',
      purchase_date: body.purchase_date || body.purchaseDate || '',
      subtotal: typeof body.subtotal === 'number' ? body.subtotal : undefined,
      total: typeof body.total === 'number' ? body.total : 0,
      item_count: typeof body.item_count === 'number' ? body.item_count : items.length,
      items,
      raw_text: body.raw_text || body.rawText || '',
      created_at: body.created_at || new Date().toISOString(),
    };

    const { error } = await auth.supabaseClient.from('receipts').insert(record);

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({
          success: true,
          savedLocallyOnly: true,
          data: record,
        });
      }
      console.error('Error inserting receipt:', error);
      return NextResponse.json({ error: 'Failed to save receipt' }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: record });
  } catch (error) {
    console.error('Receipts POST error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthedUser(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing receipt id' }, { status: 400 });
    }

    const { error } = await auth.supabaseClient
      .from('receipts')
      .delete()
      .eq('id', id)
      .eq('user_id', auth.user.id);

    if (error && !isMissingTableError(error)) {
      console.error('Error deleting receipt:', error);
      return NextResponse.json({ error: 'Failed to delete receipt' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Receipts DELETE error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
