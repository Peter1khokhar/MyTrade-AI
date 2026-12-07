import { getPipSize } from '@/lib/market/instruments';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';

// ═══════════════════════════════════════════════════════════
// GET - Fetch single trade
// ═══════════════════════════════════════════════════════════
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: 'Login ज़रूरी है' },
        { status: 401 }
      );
    }

    const { id } = await params;
    await connectDB();

    const trade = await Trade.findOne({
      _id: id,
      userId: session.user.id,
    }).lean();

    if (!trade) {
      return NextResponse.json(
        { success: false, message: 'Trade नहीं मिली' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, trade });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: 'Error fetching trade' },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════════════════════════════
// DELETE - Delete trade
// ═══════════════════════════════════════════════════════════
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: 'Login ज़रूरी है' },
        { status: 401 }
      );
    }

    const { id } = await params;
    await connectDB();

    const trade = await Trade.findOneAndDelete({
      _id: id,
      userId: session.user.id,
    });

    if (!trade) {
      return NextResponse.json(
        { success: false, message: 'Trade नहीं मिली' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Trade deleted',
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: 'Delete error' },
      { status: 500 }
    );
  }
}

// ═══════════════════════════════════════════════════════════
// PATCH - Manually close trade
// ═══════════════════════════════════════════════════════════
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: 'Login ज़रूरी है' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await req.json();
    // Manual closes are always recorded as MANUAL — outcomes like TP/SL are only set by the monitor.
    const exitPrice = Number(body?.exitPrice);
    const exitReason = 'MANUAL' as const;
    if (!Number.isFinite(exitPrice) || exitPrice <= 0) {
      return NextResponse.json({ success: false, message: 'A valid exitPrice is required' }, { status: 400 });
    }

    await connectDB();

    const trade = await Trade.findOne({
      _id: id,
      userId: session.user.id,
      status: 'ACTIVE',
    });

    if (!trade) {
      return NextResponse.json(
        { success: false, message: 'Active trade नहीं मिली' },
        { status: 404 }
      );
    }

    // Calculate pips result
    const pipMultiplier = getPipSize(trade.pair);
    const priceDiff = trade.direction === 'BUY'
      ? exitPrice - trade.entryPrice
      : trade.entryPrice - exitPrice;
    const risk = Math.abs(trade.entryPrice - trade.sl) || 1;

    trade.exitPrice = exitPrice;
    trade.exitTime = new Date();
    trade.exitReason = exitReason;
    trade.pipsResult = parseFloat((priceDiff / pipMultiplier).toFixed(1));
    trade.rResult = parseFloat((priceDiff / risk).toFixed(2));
    trade.status = 'CLOSED';

    await trade.save();

    return NextResponse.json({
      success: true,
      message: '✅ Trade close हो गई',
      trade,
    });
  } catch (error) {
    console.error('❌ Close trade error:', error);
    return NextResponse.json(
      { success: false, message: 'Close error' },
      { status: 500 }
    );
  }
}