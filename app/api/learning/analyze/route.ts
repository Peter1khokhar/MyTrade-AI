import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { DAY, hit } from '@/lib/auth/rate-limit';
import { analyzeLearning } from '@/lib/ai/learning-analyzer';

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: 'Please log in' },
        { status: 401 }
      );
    }
    
    if (!(await hit(`learn:${session.user.id}`, 5, DAY)))
      return NextResponse.json({ success: false, message: 'You can run this five times a day. Please try again tomorrow.' }, { status: 429 });
    const result = await analyzeLearning(session.user.id);
    
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Analysis failed',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return POST();
}