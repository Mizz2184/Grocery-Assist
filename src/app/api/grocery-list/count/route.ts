import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSupabase } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { count, error } = await auth.supabaseClient
      .from('grocery_list')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', auth.user.id);

    if (error) {
      console.error('Error counting grocery list items:', error);
      return NextResponse.json(
        { error: 'Failed to count grocery list items' },
        { status: 500 }
      );
    }

    return NextResponse.json({ count: count || 0 });
  } catch (error) {
    console.error('Unexpected error counting grocery list items:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}
