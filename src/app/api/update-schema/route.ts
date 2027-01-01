import { NextRequest, NextResponse } from 'next/server';
import { isProductionAdminAuthorized } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  if (!isProductionAdminAuthorized(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    success: true,
    message:
      'Schema migrations must be applied through the Supabase SQL Editor using src/db/supabase_security_hardening.sql.',
  });
}
