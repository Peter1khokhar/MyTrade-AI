import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { getMultipleTicks, SUPPORTED_PAIRS } from '@/lib/market/biquote';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Please sign in' }, { status: 401 });
  try {
    const ticks = await getMultipleTicks(SUPPORTED_PAIRS);
    
    return NextResponse.json({
      success: true,
      data: ticks,
      timestamp: new Date().toISOString(),
    });
    
  } catch (error) {
    console.error('❌ Market ticker error:', error);
    
    return NextResponse.json(
      {
        success: false,
        message: 'Market data fetch failed',
      },
      { status: 500 }
    );
  }
}