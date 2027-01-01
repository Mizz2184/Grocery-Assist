import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization header' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rcmuzstcirbulftnbcth.supabase.co';
    const anonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjbXV6c3RjaXJidWxmdG5iY3RoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDA4ODMxMTUsImV4cCI6MjA1NjQ1OTExNX0.0pg6_Qfawu96RnUft9kEQdqPrLvJk5OQ414jKNF0_Kc';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    // Verify user identity with their JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!serviceRoleKey) {
      console.error('Account deletion failed: SUPABASE_SERVICE_ROLE_KEY is not configured.');
      return NextResponse.json(
        {
          error:
            'Account deletion service is temporarily unavailable. Please contact work@paynecomputervision.com.',
        },
        { status: 503 }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Clean up all user data before deleting auth user (Google Play Data Deletion compliance)
    await adminClient.from('grocery_list').delete().eq('user_id', user.id);
    await adminClient.from('notifications').delete().eq('user_id', user.id);
    await adminClient.from('family_members').delete().eq('user_id', user.id);
    try {
      await adminClient.from('receipts').delete().eq('user_id', user.id);
    } catch {
      // Ignore if receipts table has not been provisioned yet
    }
    try {
      await adminClient.from('family_invitations').delete().eq('invited_by', user.id);
      if (user.email) {
        await adminClient.from('family_invitations').delete().eq('email', user.email.toLowerCase());
      }
    } catch {
      // Ignore if family_invitations table is not present
    }
    try {
      await adminClient.from('profiles').delete().eq('id', user.id);
    } catch {
      // Ignore if profiles table is not present
    }

    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      console.error('Error deleting Supabase user:', deleteUserError);
      return NextResponse.json({ error: 'Failed to delete user account' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
