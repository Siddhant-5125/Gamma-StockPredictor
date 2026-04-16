import Groq from 'groq-sdk';
import { getHistoricalData } from '../market/stock.ts';
import { getEMA } from '../trading/ema20.ts';
import { getRSI14 } from '../trading/rsi.ts';
import { getMacd } from '../trading/macd.ts';
import { tools } from '../agent/tools.ts';
import { AI_MODELS } from '../agent/aimodels.ts';

interface BacktestConfig {
  symbols: string[];
  initialCapital: number;
  startDate: Date;
  endDate: Date;
}

interface Position {
  symbol: string;
  quantity: number;
  entryPrice: number;
  entryDate: Date;
}

interface Trade {
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  date: Date;
  reason: string;
}

interface ModelBacktestResult {
  modelName: string;
  groqModel: string;
  trades: Trade[];
  dailyPortfolioValue: { date: Date; value: number; cash: number; positions: any[] }[];
  finalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  numberOfTrades: number;
  winRate: number;
  maxDrawdown: number;
  sharpeRatio: number;
}

const BACKTEST_PROMPT = `
You are an expert stock trader managing a portfolio.

**Your Performance:**
Days Active: {{DAYS_ACTIVE}}
Portfolio Value: ₹{{PORTFOLIO_VALUE}}
Available Cash: ₹{{AVAILABLE_CASH}}

**Current Open Positions:**
{{OPEN_POSITIONS}}

**Market Data (Technical Indicators):**
{{ALL_INDICATOR_DATA}}

**Available Tools:**
1. createPosition - Buy stocks (params: symbol, quantity, reason)
2. closePosition - Sell stocks (params: symbol, quantity, reason)

**Trading Rules:**
- Only buy if you have sufficient cash
- Use technical analysis (EMA20, MACD, RSI)
- Focus on momentum and trend following
- Manage risk wisely
- Maximum 3 positions at once
- Consider position sizing (don't use all cash on one trade)

**Technical Analysis Guide:**
- MACD > 0 = bullish momentum
- Price above EMA20 = uptrend
- RSI > 70 = overbought (consider selling)
- RSI < 30 = oversold (consider buying)
- Combined signals are stronger

Analyze the market data and make trading decisions. Be strategic and patient.
`;

async function getIndicatorsForDate(
  symbol: string,
  allPrices: number[],
  allDates: Date[],
  targetDate: Date
): Promise<any> {
  const targetDateStr = targetDate.toISOString().split('T')[0];
  const dateIndex = allDates.findIndex(d => d.toISOString().split('T')[0] === targetDateStr);
  
  if (dateIndex === -1 || dateIndex < 20) return null;
  
  const pricesUpToNow = allPrices.slice(0, dateIndex + 1);
  const currentPrice = allPrices[dateIndex];
  
  const ema20 = getEMA(pricesUpToNow, 20);
  const rsi14 = getRSI14(pricesUpToNow);
  const macd = getMacd(pricesUpToNow);
  
  return {
    currentPrice,
    ema20: ema20[ema20.length - 1],
    rsi14: rsi14[rsi14.length - 1],
    macd: macd[macd.length - 1]
  };
}

function formatMarketDataForPrompt(marketData: Map<string, any>): string {
  let output = '';
  
  for (const [symbol, data] of marketData) {
    if (!data) continue;
    
    output += `\n**${symbol}**\n`;
    output += `- Current Price: ₹${data.currentPrice.toFixed(2)}\n`;
    output += `- EMA(20): ₹${data.ema20.toFixed(2)}\n`;
    output += `- RSI(14): ${data.rsi14.toFixed(2)}\n`;
    output += `- MACD: ${data.macd.toFixed(4)}\n`;
    
    const signals = [];
    if (data.rsi14 < 30) signals.push('RSI oversold');
    if (data.rsi14 > 70) signals.push('RSI overbought');
    if (data.currentPrice > data.ema20) signals.push('Price above EMA20');
    if (data.currentPrice < data.ema20) signals.push('Price below EMA20');
    if (data.macd > 0) signals.push('MACD positive');
    if (data.macd < 0) signals.push('MACD negative');
    
    output += `- Signals: ${signals.join(', ')}\n`;
  }
  
  return output;
}

export async function runAIBacktest(config: BacktestConfig): Promise<ModelBacktestResult[]> {
  const { symbols, initialCapital, startDate, endDate } = config;
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  
  // Fetch historical data for all symbols
  const symbolsData = new Map();
  
  for (const symbol of symbols) {
    try {
      const data = await getHistoricalData(symbol, '1day', 150);
      
      const filteredData = data.rawData.filter((d: any) => {
        const date = new Date(d.datetime);
        return date >= startDate && date <= endDate;
      });
      
      if (filteredData.length === 0) {
        console.warn(`No data for ${symbol} in the specified date range`);
        continue;
      }
      
      symbolsData.set(symbol, {
        dates: filteredData.map((d: any) => new Date(d.datetime)),
        prices: filteredData.map((d: any) => parseFloat(d.close))
      });
    } catch (error) {
      console.error(`Error fetching data for ${symbol}:`, error);
    }
  }
  
  if (symbolsData.size === 0) {
    throw new Error('No valid data available for backtesting');
  }
  
  // Get all unique trading days
  const allDates = new Set<string>();
  for (const [symbol, data] of symbolsData) {
    data.dates.forEach((d: Date) => allDates.add(d.toISOString().split('T')[0]));
  }
  const sortedDates = Array.from(allDates).sort().map(d => new Date(d));
  
  // Run backtest for each AI model
  const results: ModelBacktestResult[] = [];
  
  for (const aiModel of AI_MODELS) {
    console.log(`\n🤖 Running backtest for ${aiModel.name}...`);
    
    let cash = initialCapital;
    const positions: Map<string, Position> = new Map();
    const trades: Trade[] = [];
    const dailyPortfolioValue: any[] = [];
    
    // Simulate trading day by day, calling AI every 3-5 days
    let daysSinceLastDecision = 0;
    const decisionInterval = 3; // AI makes decisions every 3 days
    
    for (let i = 0; i < sortedDates.length; i++) {
      const currentDate = sortedDates[i];
      daysSinceLastDecision++;
      
      // Get current market data for all symbols
      const marketData = new Map();
      const currentPrices = new Map();
      
      for (const symbol of symbols) {
        const data = symbolsData.get(symbol);
        if (!data) continue;
        
        const indicators = await getIndicatorsForDate(symbol, data.prices, data.dates, currentDate);
        if (indicators) {
          marketData.set(symbol, indicators);
          currentPrices.set(symbol, indicators.currentPrice);
        }
      }
      
      // AI makes trading decisions every N days
      if (daysSinceLastDecision >= decisionInterval && marketData.size > 0) {
        daysSinceLastDecision = 0;
        
        // Format data for AI
        const openPositionsStr = positions.size === 0 
          ? "No open positions"
          : Array.from(positions.values())
              .map(p => `${p.symbol}: ${p.quantity} shares @ ₹${p.entryPrice.toFixed(2)}`)
              .join('\n');
        
        const marketDataStr = formatMarketDataForPrompt(marketData);
        
        let positionsValue = 0;
        for (const [symbol, position] of positions) {
          const price = currentPrices.get(symbol);
          if (price) positionsValue += position.quantity * price;
        }
        
        const prompt = BACKTEST_PROMPT
          .replace('{{DAYS_ACTIVE}}', i.toString())
          .replace('{{PORTFOLIO_VALUE}}', (cash + positionsValue).toFixed(2))
          .replace('{{AVAILABLE_CASH}}', cash.toFixed(2))
          .replace('{{OPEN_POSITIONS}}', openPositionsStr)
          .replace('{{ALL_INDICATOR_DATA}}', marketDataStr);
        
        try {
          // Call AI model
          const response = await groq.chat.completions.create({
            model: aiModel.groqModelName,
            messages: [
              { role: "system", content: prompt },
              { role: "user", content: "Analyze the market and make trading decisions if needed." }
            ],
            tools,
            tool_choice: "auto",
            temperature: 0.7,
            max_tokens: 1000
          });
          
          const assistantMessage = response.choices[0].message;
          
          // Process tool calls (trades)
          if (assistantMessage.tool_calls?.length) {
            for (const toolCall of assistantMessage.tool_calls) {
              try {
                const functionName = toolCall.function.name;
                let args;
                
                // Try to parse arguments, handle malformed JSON
                try {
                  args = JSON.parse(toolCall.function.arguments);
                } catch (parseError) {
                  console.log(`  ⚠️  ${aiModel.name} - Invalid JSON in tool call, skipping`);
                  continue;
                }
                
                if (functionName === "createPosition" && args.symbol && args.quantity) {
                  const symbol = args.symbol;
                  const quantity = parseInt(args.quantity);
                  const price = currentPrices.get(symbol);
                  
                  if (price && cash >= price * quantity && !positions.has(symbol) && positions.size < 3) {
                    const cost = price * quantity;
                    cash -= cost;
                    
                    positions.set(symbol, {
                      symbol,
                      quantity,
                      entryPrice: price,
                      entryDate: currentDate
                    });
                    
                    trades.push({
                      symbol,
                      type: 'BUY',
                      quantity,
                      price,
                      date: currentDate,
                      reason: (args.reason || 'AI decision').substring(0, 100)
                    });
                    
                    console.log(`  ✅ ${aiModel.name} BUY: ${quantity} ${symbol} @ ₹${price.toFixed(2)}`);
                  }
                } else if (functionName === "closePosition" && args.symbol) {
                  const symbol = args.symbol;
                  const position = positions.get(symbol);
                  const price = currentPrices.get(symbol);
                  
                  if (position && price) {
                    const quantity = args.quantity ? Math.min(parseInt(args.quantity), position.quantity) : position.quantity;
                    const proceeds = price * quantity;
                    cash += proceeds;
                    
                    trades.push({
                      symbol,
                      type: 'SELL',
                      quantity,
                      price,
                      date: currentDate,
                      reason: (args.reason || 'AI decision').substring(0, 100)
                    });
                    
                    if (quantity === position.quantity) {
                      positions.delete(symbol);
                    } else {
                      position.quantity -= quantity;
                    }
                    
                    console.log(`  ✅ ${aiModel.name} SELL: ${quantity} ${symbol} @ ₹${price.toFixed(2)}`);
                  }
                }
              } catch (toolError: any) {
                console.log(`  ⚠️  ${aiModel.name} - Error processing tool call: ${toolError.message}`);
              }
            }
          }
        } catch (error) {
          console.error(`  ❌ Error calling AI for ${aiModel.name}:`, error);
        }
      }
      
      // Calculate daily portfolio value
      let positionsValue = 0;
      const currentPositions: any[] = [];
      
      for (const [symbol, position] of positions) {
        const price = currentPrices.get(symbol);
        if (price) {
          positionsValue += position.quantity * price;
          currentPositions.push({
            symbol,
            quantity: position.quantity,
            entryPrice: position.entryPrice,
            currentPrice: price,
            value: position.quantity * price,
            pnl: (price - position.entryPrice) * position.quantity
          });
        }
      }
      
      dailyPortfolioValue.push({
        date: currentDate,
        value: cash + positionsValue,
        cash,
        positions: currentPositions
      });
    }
    
    // Close all remaining positions at the end
    const lastDate = sortedDates[sortedDates.length - 1];
    for (const [symbol, position] of positions) {
      const data = symbolsData.get(symbol);
      if (!data) continue;
      
      const lastPrice = data.prices[data.prices.length - 1];
      const proceeds = position.quantity * lastPrice;
      cash += proceeds;
      
      trades.push({
        symbol,
        type: 'SELL',
        quantity: position.quantity,
        price: lastPrice,
        date: lastDate,
        reason: 'End of backtest'
      });
    }
    
    positions.clear();
    
    const finalValue = cash;
    const totalReturn = finalValue - initialCapital;
    const totalReturnPercent = (totalReturn / initialCapital) * 100;
    
    // Calculate metrics
    const winningTrades = trades.filter((t, i) => {
      if (t.type === 'SELL' && i > 0) {
        const buyTrade = trades.slice(0, i).reverse().find(
          bt => bt.type === 'BUY' && bt.symbol === t.symbol
        );
        return buyTrade && t.price > buyTrade.price;
      }
      return false;
    });
    
    const totalSellTrades = trades.filter(t => t.type === 'SELL' && t.reason !== 'End of backtest').length;
    const winRate = totalSellTrades > 0 ? (winningTrades.length / totalSellTrades) * 100 : 0;
    
    // Calculate max drawdown
    let maxValue = initialCapital;
    let maxDrawdown = 0;
    
    for (const day of dailyPortfolioValue) {
      if (day.value > maxValue) maxValue = day.value;
      const drawdown = ((maxValue - day.value) / maxValue) * 100;
      if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    }
    
    // Calculate Sharpe ratio
    const returns = dailyPortfolioValue.map((day, i) => {
      if (i === 0) return 0;
      return (day.value - dailyPortfolioValue[i - 1].value) / dailyPortfolioValue[i - 1].value;
    }).slice(1);
    
    const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const stdDev = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
    );
    const sharpeRatio = stdDev !== 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;
    
    console.log(`  📊 ${aiModel.name}: ₹${finalValue.toFixed(2)} (${totalReturnPercent.toFixed(2)}%)`);
    
    results.push({
      modelName: aiModel.name,
      groqModel: aiModel.groqModelName,
      trades,
      dailyPortfolioValue,
      finalValue,
      totalReturn,
      totalReturnPercent,
      numberOfTrades: trades.length,
      winRate,
      maxDrawdown,
      sharpeRatio
    });
  }
  
  // Sort by total return
  results.sort((a, b) => b.totalReturn - a.totalReturn);
  
  return results;
}