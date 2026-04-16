import { runAIBacktest } from './ai-backtest.ts';
import { runMLBacktest } from './ml-backtest.ts';

interface BacktestConfig {
  symbols: string[];
  initialCapital: number;
  startDate: Date;
  endDate: Date;
  mlApiUrl?: string; // Optional ML API URL
}

export async function runCombinedBacktest(config: BacktestConfig) {
  const results: any[] = [];
  
  // Run AI model backtests (LLMs)
  const aiResults = await runAIBacktest(config);
  results.push(...aiResults);
  
  // Run ML model backtest if API URL provided
  if (config.mlApiUrl) {
    const mlResult = await runMLBacktest({
      ...config,
      mlApiUrl: config.mlApiUrl
    });
    results.push(mlResult);
  }
  
  // Sort by total return
  results.sort((a, b) => b.totalReturn - a.totalReturn);
  
  return results;
}