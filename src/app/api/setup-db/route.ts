import { NextRequest, NextResponse } from 'next/server';
import { isProductionAdminAuthorized } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  if (!isProductionAdminAuthorized(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    success: true,
    message:
      'Run src/db/supabase_security_hardening.sql in the Supabase SQL Editor to initialize tables and strict Row Level Security policies.',
  });
}
