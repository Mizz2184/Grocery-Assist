import { NextRequest, NextResponse } from 'next/server';
import { isProductionAdminAuthorized } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  if (!isProductionAdminAuthorized(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    success: true,
    message:
      'Use src/db/supabase_security_hardening.sql in the Supabase SQL Editor to manage tables and RLS policies safely.',
  });
}
