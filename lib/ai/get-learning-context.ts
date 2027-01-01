import connectDB from '@/lib/db/connect';
import LearningLog, { LEARNING_ENGINE } from '@/lib/db/models/LearningLog';
import mongoose from 'mongoose';
import Trade from '@/lib/db/models/Trade';
import type { PastTrades } from '@/lib/ai/lean';

// ═══════════════════════════════════════════════════════════
// 🧠 Get Latest Learning Context for Signal Generation
// ═══════════════════════════════════════════════════════════
export async function getLearningContext(userId: string): Promise<string> {
  try {
    await connectDB();
    
    const latestLog = await LearningLog.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      engine: LEARNING_ENGINE,
    })
      .sort({ createdAt: -1 })
      .lean();
    
    if (!latestLog) {
      console.log('📚 No learning data available yet');
      return '';
    }
    
    // Build context string
    const context = `
═══════════════════════════════════════
🎓 LEARNED PATTERNS (from your past ${latestLog.tradesAnalyzed} trades):
═══════════════════════════════════════

📊 Performance Summary:
- Win Rate: ${latestLog.winRate}%
- Best Pair: ${latestLog.bestPair} (${latestLog.bestPairWinRate}% WR)
- Worst Pair: ${latestLog.worstPair} (${latestLog.worstPairWinRate}% WR)
- Best Strategy: ${latestLog.bestStrategy}

🧠 Lessons Learned:
${latestLog.lessons.map((l, i) => `${i + 1}. ${l}`).join('\n')}

💡 Priority Adjustments:
${latestLog.improvements.map((imp, i) => `${i + 1}. ${imp}`).join('\n')}

🎯 Current Focus:
${latestLog.refinedPromptSummary}

APPLY THESE LESSONS when generating the signal:
- Prioritize best performing pairs and timeframes
- Avoid worst performing pairs or apply extra caution
- Use the best performing strategy when applicable
`;

    console.log('📚 Learning context loaded:', {
      promptVersion: latestLog.promptVersion,
      tradesAnalyzed: latestLog.tradesAnalyzed,
      lessonsCount: latestLog.lessons.length,
    });
    
    return context;
    
  } catch (error) {
    console.error('❌ Failed to load learning context:', error);
    return '';
  }
}

/** The user's last closed trades on this market and timeframe, so the engine can react to its own mistakes. */
export async function getPastTrades(userId: string, pair: string, timeframe: string): Promise<PastTrades> {
  const out: PastTrades = { BUY: [], SELL: [] };
  const trades = await Trade.find({ userId, pair, timeframe, status: 'CLOSED', setup: { $exists: true }, rResult: { $ne: null } })
    .sort({ exitTime: -1 })
    .limit(20)
    .select('direction rResult')
    .lean();
  for (const t of trades) out[t.direction].push(t.rResult!);
  return out;
}
