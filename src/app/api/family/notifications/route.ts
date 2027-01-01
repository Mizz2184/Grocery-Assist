import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSupabase, isValidUuid } from '@/lib/serverSecurity';

// Get notifications for the current user
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabaseClient } = auth;

    const { data: notifications, error: fetchError } = await supabaseClient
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

    if (fetchError) {
      console.error('Error fetching notifications:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
    }

    const senderIds = (notifications || [])
      .map((n) => n.sender_id)
      .filter((id): id is string => Boolean(id));

    const senderProfileMap = new Map<string, { id: string; name: string | null; avatar_url: string | null }>();
    if (senderIds.length > 0) {
      const { data: senderProfiles, error: profilesError } = await supabaseClient
        .from('profiles')
        .select('id, name, avatar_url')
        .in('id', senderIds);

      if (profilesError) {
        console.error('Error fetching sender profiles:', profilesError);
      } else {
        senderProfiles?.forEach((profile) => senderProfileMap.set(profile.id, profile));
      }
    }

    const transformedNotifications = (notifications || []).map((notification) => ({
      ...notification,
      sender: notification.sender_id
        ? senderProfileMap.get(notification.sender_id) || { name: 'Unknown User', avatar_url: null }
        : { name: 'System', avatar_url: null },
    }));

    return NextResponse.json(transformedNotifications);
  } catch (error) {
    console.error('Unexpected error in GET /api/family/notifications:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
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
