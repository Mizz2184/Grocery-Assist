import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

function isMissingTableOrColumn(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST200' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('relationship')
  );
}

// Get notifications for the current user
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    let notifications: any[] | null = null;
    let fetchError: any = null;

    // 1. Try enriched query with family group name
    const primary = await supabaseClient
      .from('notifications')
      .select(`
        id,
        user_id,
        family_id,
        sender_id,
        type,
        message,
        read,
        read_at,
        created_at,
        family:family_groups(name)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    notifications = primary.data;
    fetchError = primary.error;

    // 2. Fallback to simple select('*') if join/relationship or optional columns differ
    if (fetchError) {
      console.warn('Primary notifications query failed, trying simple query:', fetchError.code, fetchError.message);
      const fallback = await supabaseClient
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (!fallback.error) {
        notifications = fallback.data;
        fetchError = null;
      } else if (isMissingTableOrColumn(fallback.error)) {
        // Table not provisioned yet — return empty list gracefully instead of 500
        return NextResponse.json([]);
      } else {
        fetchError = fallback.error;
      }
    }

    if (fetchError) {
      console.error('Error fetching notifications:', fetchError);
      return NextResponse.json([]);
    }

    const rows = notifications || [];
    const senderIds = rows
      .map((n) => n.sender_id)
      .filter((id): id is string => Boolean(id));

    const senderProfileMap = new Map<string, { id: string; name: string | null; avatar_url: string | null }>();
    if (senderIds.length > 0) {
      const { data: senderProfiles } = await supabaseClient
        .from('profiles')
        .select('id, name, avatar_url')
        .in('id', senderIds);

      senderProfiles?.forEach((profile) => senderProfileMap.set(profile.id, profile));
    }

    const transformedNotifications = rows.map((notification) => ({
      ...notification,
      sender: notification.sender_id
        ? senderProfileMap.get(notification.sender_id) || { name: 'Unknown User', avatar_url: null }
        : { name: 'System', avatar_url: null },
    }));

    return NextResponse.json(transformedNotifications);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/notifications:', error);
    return NextResponse.json([]);
  }
}

// Mark notifications as read
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { notificationIds } = await request.json();
    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const validIds = notificationIds.filter((id): id is string => isValidUuid(id)).slice(0, 100);
    if (validIds.length === 0) {
      return NextResponse.json({ error: 'No valid notification IDs provided' }, { status: 400 });
    }

    const { error: updateError } = await supabaseClient
      .from('notifications')
      .update({
        read: true,
        read_at: new Date().toISOString(),
      })
      .in('id', validIds)
      .eq('user_id', user.id);

    if (updateError) {
      console.error('Error updating notifications:', updateError);
      return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in PUT /api/family/notifications:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Delete a notification
export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const url = new URL(request.url);
    const notificationId = url.searchParams.get('id');
    if (!isValidUuid(notificationId)) {
      return NextResponse.json({ error: 'Valid notification ID is required' }, { status: 400 });
    }

    const { error: deleteError } = await supabaseClient
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('user_id', user.id);

    if (deleteError) {
      console.error('Error deleting notification:', deleteError);
      return NextResponse.json({ error: 'Failed to delete notification' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Unexpected error in DELETE /api/family/notifications:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
