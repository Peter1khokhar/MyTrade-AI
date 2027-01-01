import { generateJson } from '@/lib/ai/model';
import connectDB from '@/lib/db/connect';
import Trade from '@/lib/db/models/Trade';
import LearningLog, { LEARNING_ENGINE } from '@/lib/db/models/LearningLog';
import mongoose from 'mongoose';

// ═══════════════════════════════════════════════════════════
// 📊 Calculate trade statistics
// ═══════════════════════════════════════════════════════════
function calculateStats(trades: any[]) {
  const closedTrades = trades.filter((t) => t.status === 'CLOSED');
  
  const wins = closedTrades.filter((t) => 
    t.exitReason === 'TP1_HIT' || 
    t.exitReason === 'TP2_HIT' || 
    t.exitReason === 'TP3_HIT'
  ).length;
  
  const losses = closedTrades.filter((t) => 
    t.exitReason === 'SL_HIT'
  ).length;
  
  const timeouts = closedTrades.filter((t) => 
    t.exitReason === 'TIMEOUT'
  ).length;
  
  const totalPips = closedTrades.reduce((sum, t) => 
    sum + (t.pipsResult || 0), 0
  );
  
  const avgPips = closedTrades.length > 0 
    ? totalPips / closedTrades.length 
    : 0;
  
  const winRate = closedTrades.length > 0 
    ? (wins / closedTrades.length) * 100 
    : 0;
  
  // Per-pair analysis
  const pairStats: Record<string, { wins: number; total: number }> = {};
  closedTrades.forEach((t) => {
    if (!pairStats[t.pair]) pairStats[t.pair] = { wins: 0, total: 0 };
    pairStats[t.pair].total++;
    if (t.exitReason?.includes('TP')) pairStats[t.pair].wins++;
  });
  
  let bestPair = '';
  let bestPairWinRate = 0;
  let worstPair = '';
  let worstPairWinRate = 100;
  
  Object.entries(pairStats).forEach(([pair, stats]) => {
    const wr = (stats.wins / stats.total) * 100;
    if (stats.total >= 2 && wr > bestPairWinRate) {
      bestPair = pair;
      bestPairWinRate = wr;
    }
    if (stats.total >= 2 && wr < worstPairWinRate) {
      worstPair = pair;
      worstPairWinRate = wr;
    }
  });
  
  // Per-strategy analysis
  const strategyStats: Record<string, { wins: number; total: number }> = {};
  closedTrades.forEach((t) => {
    const strategy = t.strategy || 'Unknown';
    if (!strategyStats[strategy]) strategyStats[strategy] = { wins: 0, total: 0 };
    strategyStats[strategy].total++;
    if (t.exitReason?.includes('TP')) strategyStats[strategy].wins++;
  });
  
  let bestStrategy = '';
  let worstStrategy = '';
  let bestStrategyWR = 0;
  let worstStrategyWR = 100;
  
  Object.entries(strategyStats).forEach(([strategy, stats]) => {
    const wr = (stats.wins / stats.total) * 100;
    if (stats.total >= 2 && wr > bestStrategyWR) {
      bestStrategy = strategy;
      bestStrategyWR = wr;
    }
    if (stats.total >= 2 && wr < worstStrategyWR) {
      worstStrategy = strategy;
      worstStrategyWR = wr;
    }
  });
  
  return {
    tradesAnalyzed: closedTrades.length,
    wins,
    losses,
    timeouts,
    winRate: parseFloat(winRate.toFixed(1)),
    avgPips: parseFloat(avgPips.toFixed(1)),
    totalPips: parseFloat(totalPips.toFixed(1)),
    bestPair,
    bestPairWinRate: parseFloat(bestPairWinRate.toFixed(1)),
    worstPair,
    worstPairWinRate: parseFloat(worstPairWinRate.toFixed(1)),
    bestStrategy,
    worstStrategy,
  };
}

// ═══════════════════════════════════════════════════════════
// 🤖 AI Analysis for Lessons Learned
// ═══════════════════════════════════════════════════════════
async function generateLessonsAndImprovements(stats: any, trades: any[]) {
  const recentTradesSummary = trades.slice(0, 20).map((t) => ({
    pair: t.pair,
    direction: t.direction,
    timeframe: t.timeframe,
    strategy: t.strategy,
    exitReason: t.exitReason,
    pips: t.pipsResult,
    confidence: t.confidence,
    mfe: t.mfe,
    mae: t.mae,
  }));
  
  const prompt = `
You are an expert trading coach analyzing performance data.

═══════════════════════════════════════
PERFORMANCE STATS (${stats.tradesAnalyzed} trades):
═══════════════════════════════════════
Win Rate: ${stats.winRate}% (${stats.wins} wins, ${stats.losses} losses)
Average Pips: ${stats.avgPips}
Total Pips: ${stats.totalPips}

Best Pair: ${stats.bestPair} (${stats.bestPairWinRate}% WR)
Worst Pair: ${stats.worstPair} (${stats.worstPairWinRate}% WR)
Best Strategy: ${stats.bestStrategy}
Worst Strategy: ${stats.worstStrategy}

═══════════════════════════════════════
RECENT TRADES:
═══════════════════════════════════════
${JSON.stringify(recentTradesSummary, null, 2)}

═══════════════════════════════════════
CRITICAL INSTRUCTIONS:
═══════════════════════════════════════
1. You MUST provide AT LEAST 3 lessons
2. You MUST provide AT LEAST 3 improvements
3. promptSummary is MANDATORY - cannot be empty
4. Reply in ENGLISH only
5. NO extra text outside JSON

Reply in EXACTLY this format:
{
  "lessons": [
    "Specific observation about what worked or failed",
    "Another specific lesson from data patterns",
    "Third lesson about pairs or strategies"
  ],
  "improvements": [
    "Specific actionable recommendation",
    "Another improvement to implement",
    "Third improvement for next trades"
  ],
  "promptSummary": "One sentence summary: Focus on X pairs during Y, avoid Z"
}

DO NOT return empty arrays. Every field MUST have content.
`;

  try {
    const text = await generateJson(prompt);
    const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? '');
    if (!Array.isArray(parsed.lessons) || !Array.isArray(parsed.improvements) || !parsed.promptSummary) throw new Error('AI returned incomplete JSON');
    return parsed;
  } catch (error) {
    console.error('[learning] AI unavailable, using the measured stats:', error instanceof Error ? error.message : error);
    const few = stats.tradesAnalyzed < 30;
    return {
      lessons: [
        `${stats.wins} of ${stats.tradesAnalyzed} closed trades reached a target (${stats.winRate}%), ${stats.losses} were stopped out.`,
        `The average result was ${stats.avgPips} pips per trade.`,
        stats.bestPair ? `${stats.bestPair} did best (${stats.bestPairWinRate}%), ${stats.worstPair} did worst (${stats.worstPairWinRate}%).` : 'No pair has enough trades to compare yet.',
      ],
      improvements: [
        few ? 'Collect at least 30 closed trades before changing anything. Smaller samples are mostly luck.' : `Be more selective on ${stats.worstPair || 'the weakest pair'}.`,
        'Risk the same small share of the account on every trade.',
        'Follow the stop. Do not move it further away.',
      ],
      promptSummary: few ? 'Too few trades to favour any pair or strategy yet.' : `Be selective on ${stats.worstPair || 'weak pairs'}.`,
    };
  }
}

// ═══════════════════════════════════════════════════════════
// 🎯 Main Learning Function
// ═══════════════════════════════════════════════════════════
export async function analyzeLearning(userId: string) {
  console.log('\n' + '='.repeat(60));
  console.log('🧠 Learning Analysis started for user:', userId);
  console.log('='.repeat(60));
  
  try {
    await connectDB();
    
    const MIN_TRADES = 3;
    const trades = await Trade.find({
      userId: new mongoose.Types.ObjectId(userId),
      status: 'CLOSED',
      setup: { $exists: true },
    })
      .sort({ exitTime: -1 })
      .limit(50)
      .lean();
    
    if (trades.length < MIN_TRADES) {
      console.log(`⚠️ Only ${trades.length} trades, need ${MIN_TRADES} minimum`);
      return {
        success: false,
        message: `Need at least ${MIN_TRADES} closed trades (you have ${trades.length})`,
        tradesAnalyzed: trades.length,
      };
    }
    
    const stats = calculateStats(trades);
    console.log('📊 Stats:', stats);
    
    const lastLog = await LearningLog.findOne({ 
      userId: new mongoose.Types.ObjectId(userId),
      engine: LEARNING_ENGINE,
    }).sort({ createdAt: -1 });
    
    const promptVersion = lastLog ? lastLog.promptVersion + 1 : 1;
    
    console.log('🤖 Asking AI for lessons...');
    const aiAnalysis = await generateLessonsAndImprovements(stats, trades);
    console.log('✅ AI analysis complete');
    
    const periodEnd = new Date();
    const periodStart = trades[trades.length - 1]?.entryTime || new Date();
    
    const learningLog = await LearningLog.create({
      userId: new mongoose.Types.ObjectId(userId),
      periodStart,
      periodEnd,
      promptVersion,
      engine: LEARNING_ENGINE,
      ...stats,
      lessons: aiAnalysis.lessons || [],
      improvements: aiAnalysis.improvements || [],
      refinedPromptSummary: aiAnalysis.promptSummary || '',
    });
    
    console.log('💾 Learning log saved:', learningLog._id);
    console.log(`📈 Prompt version: ${promptVersion}`);
    
    return {
      success: true,
      learningLog,
      stats,
      aiAnalysis,
    };
    
  } catch (error) {
    console.error('❌ Learning analysis error:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Analysis failed',
    };
  }
}

// ═══════════════════════════════════════════════════════════
// 🔄 Auto-Trigger Learning
// ═══════════════════════════════════════════════════════════
export async function autoTriggerLearning(userId: string) {
  try {
    await connectDB();
    
    const lastLog = await LearningLog.findOne({ 
      userId: new mongoose.Types.ObjectId(userId),
      engine: LEARNING_ENGINE,
    }).sort({ createdAt: -1 });
    
    const tradesSinceLastLog = await Trade.countDocuments({
      userId: new mongoose.Types.ObjectId(userId),
      status: 'CLOSED',
      setup: { $exists: true },
      exitTime: lastLog ? { $gt: lastLog.createdAt } : { $exists: true },
    });
    
    console.log(`📊 Trades since last learning: ${tradesSinceLastLog}`);
    
    if (tradesSinceLastLog >= 20) {
      console.log('🎯 Triggering auto-learning...');
      return await analyzeLearning(userId);
    }
    
    return {
      success: false,
      message: `Not enough new trades (${tradesSinceLastLog}/20)`,
      tradesSinceLastLog,
    };
    
  } catch (error) {
    console.error('❌ Auto-trigger error:', error);
    return { success: false, message: 'Auto-trigger failed' };
  }
}