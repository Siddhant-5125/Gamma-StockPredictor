import express from 'express';
import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import { getMarketAnalysis } from './market/stock.ts';
import { tools } from './agent/tools.ts';
import { invokeTools } from './agent/invoke.ts';
import { PROMPT, prisma } from './agent/prompt.ts';
import { calculateModelPNL } from './trading/executetrade.ts';
import { AI_MODELS } from './agent/aimodels.ts';
import cors from 'cors';  
import path from 'path';  
import { runAIBacktest } from './backtesting/ai-backtest.ts';
import { runCombinedBacktest } from './backtesting/combined-backtest.ts';


dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function formatMarketData(symbols: string[]) {
    const analyses = await Promise.all(symbols.map(symbol => getMarketAnalysis(symbol)));
    return analyses.map(a => `
**${a.symbol}**
- Current Price: $${a.currentPrice.toFixed(2)}
- EMA(20): ${(a.indicators.ema20 ?? 0).toFixed(2)}
- RSI(14): ${(a.indicators.rsi14 ?? 0).toFixed(2)}
- MACD: ${(a.indicators.macd ?? 0).toFixed(4)}
- Signals: ${a.analysis.join(', ')}
    `).join('\n');
}

async function getOpenPositions(modelId: string) {
    const positions = await prisma.positions.findMany({ where: { modelId } });
    if (positions.length === 0) return "No open positions";
    return positions.map(p => `${p.symbol}: ${p.quantity} shares @ $${p.averagePrice.toFixed(2)} avg`).join('\n');
}

async function getPortfolioValue(modelId: string) {
    const portfolioSize = await prisma.portfolioSize.findFirst({
        where: { modelId },
        orderBy: { createdAt: 'desc' }
    });
    
    const initialCash = portfolioSize ? parseFloat(portfolioSize.netPortfolio) : 100000;
    const positions = await prisma.positions.findMany({ where: { modelId } });
    const positionsCost = positions.reduce((sum: any, p: any) => sum + (p.averagePrice * p.quantity), 0);
    const pnl = await calculateModelPNL(modelId);
    
    return {
        initialCash,
        availableCash: initialCash - positionsCost,
        currentValue: initialCash + pnl,
        pnl
    };
}

async function runTradingAgent(modelId: string, symbols: string[]) {
    const model = await prisma.models.findUnique({ where: { id: modelId } });
    const marketData = await formatMarketData(symbols);
    const openPositions = await getOpenPositions(modelId);
    const portfolio = await getPortfolioValue(modelId);
    
    const prompt = PROMPT
        .replace('{{INVOKATION_TIMES}}', model!.invocationCount.toString())
        .replace('{{PORTFOLIO_VALUE}}', `$${portfolio.currentValue.toFixed(2)}`)
        .replace('{{AVAILABLE_CASH}}', `$${portfolio.availableCash.toFixed(2)}`)
        .replace('{{OPEN_POSITIONS}}', openPositions)
        .replace('{{ALL_INDICATOR_DATA}}', marketData);
    
    console.log(`[${model!.name}] Running trade analysis...`);
    
    const response = await groq.chat.completions.create({
        model: model!.groqmodelname,
        messages: [
            { role: "system", content: prompt },
            { role: "user", content: "Analyze the market data and make trading decisions." }
        ],
        tools,
        tool_choice: "auto",
        temperature: 0.7
    });
    
    const assistantMessage = response.choices[0]?.message;
    if (!assistantMessage) {
        throw new Error('Model response did not contain a valid assistant message');
    }
    
    const invocation = await prisma.invocations.create({
        data: { modelId, response: JSON.stringify(assistantMessage) }
    });
    
    await prisma.models.update({
        where: { id: modelId },
        data: { invocationCount: { increment: 1 } }
    });
    
    if (assistantMessage.tool_calls?.length) {
        await invokeTools(assistantMessage.tool_calls, modelId, invocation.id);
    }
    
    const finalPortfolio = await getPortfolioValue(modelId);
    
    return {
        modelId,
        modelName: model!.name,
        groqModel: model!.groqmodelname,
        portfolio: finalPortfolio
    };
}

async function compareAllModels(symbols: string[]) {
    const models = await prisma.models.findMany();
    const results = await Promise.all(models.map(model => runTradingAgent(model.id, symbols)));
    const sortedResults = results.sort((a, b) => b.portfolio.pnl - a.portfolio.pnl);
    
    console.table(sortedResults.map((r, i) => ({
        Rank: i + 1,
        Model: r.modelName,
        'Portfolio Value': `$${r.portfolio.currentValue.toFixed(2)}`,
        'P&L': `$${r.portfolio.pnl.toFixed(2)}`,
        'ROI': `${((r.portfolio.pnl / r.portfolio.initialCash) * 100).toFixed(2)}%`
    })));
    
    return sortedResults;
}

async function initializeModels(initialCash = 100000) {
    const createdModels = [];
    
    for (const aiModel of AI_MODELS) {
        const existing = await prisma.models.findUnique({ where: { name: aiModel.name } });
        
        if (existing) {
            createdModels.push(existing);
            continue;
        }
        
        const model = await prisma.models.create({
            data: {
                name: aiModel.name,
                groqmodelname: aiModel.groqModelName,
                apikey: process.env.GROQ_API_KEY || '',
                accountIndexx: 'default'
            }
        });
        
        await prisma.portfolioSize.create({
            data: { modelId: model.id, netPortfolio: initialCash.toString() }
        });
        
        createdModels.push(model);
    }
    
    return createdModels;
}

async function getLeaderboard() {
    const models = await prisma.models.findMany();
    
    const leaderboard = await Promise.all(
        models.map(async (model) => {
            const portfolio = await getPortfolioValue(model.id);
            const positions = await prisma.positions.findMany({ where: { modelId: model.id } });
            
            return {
                name: model.name,
                groqModel: model.groqmodelname,
                invocations: model.invocationCount,
                portfolioValue: portfolio.currentValue,
                pnl: portfolio.pnl,
                roi: (portfolio.pnl / portfolio.initialCash) * 100,
                openPositions: positions.length,
                availableCash: portfolio.availableCash
            };
        })
    );
    
    return leaderboard.sort((a, b) => b.pnl - a.pnl);
}

// API Routes
app.post('/initialize', async (req, res) => {
    const { initialCash = 100000 } = req.body || {};
    const models = await initializeModels(initialCash);
    res.json({ models: models.map(m => ({ id: m.id, name: m.name, groqModel: m.groqmodelname })) });
});

app.post('/trade-all', async (req, res) => {
    const { symbols = ['AAPL', 'NVDA', 'TSLA'] } = req.body || {};
    const results = await compareAllModels(symbols);
    res.json({ comparison: results, winner: results[0] });
});

app.get('/leaderboard', async (req, res) => {
    const leaderboard = await getLeaderboard();
    res.json(leaderboard);
});

app.post('/reset', async (req, res) => {
    await prisma.positions.deleteMany({});
    await prisma.toolCalls.deleteMany({});
    await prisma.invocations.deleteMany({});
    await prisma.portfolioSize.deleteMany({});
    await prisma.models.deleteMany({});
    res.json({ message: 'All data deleted. Call /initialize to start fresh.' });
});

// Add before existing routes
app.get('/performance', async (req, res) => {
    const allPortfolioSnapshots = await prisma.portfolioSize.findMany({
        orderBy: { createdAt: 'asc' },
        include: { model: true }
    });
    
    res.json({
        data: allPortfolioSnapshots,
        lastUpdated: new Date()
    });
});

app.get('/invocations', async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 30;
    
    const invocations = await prisma.invocations.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
            model: true,
            toolCalls: {
                orderBy: { createdAt: 'asc' }
            }
        }
    });
    
    res.json({ data: invocations });
});

// app.post('/backtest', async (req, res) => {
//   try {
//     const { 
//       symbols = ['TCS.NS', 'INFY.NS', 'RELIANCE.NS'], 
//       initialCapital = 100000,
//       daysBack = 60
//     } = req.body || {};
    
//     const endDate = new Date();
//     const startDate = new Date();
//     startDate.setDate(startDate.getDate() - daysBack);
    
//     console.log(`Starting AI backtest for ${symbols.join(', ')} from ${startDate.toDateString()} to ${endDate.toDateString()}`);
    
//     const results = await runAIBacktest({
//       symbols,
//       initialCapital,
//       startDate,
//       endDate
//     });
    
//     const formattedResults = results.map(r => ({
//       ...r,
//       summary: {
//         modelName: r.modelName,
//         groqModel: r.groqModel,
//         initialCapital,
//         finalValue: r.finalValue,
//         totalReturn: r.totalReturn,
//         totalReturnPercent: r.totalReturnPercent.toFixed(2) + '%',
//         numberOfTrades: r.numberOfTrades,
//         winRate: r.winRate.toFixed(2) + '%',
//         maxDrawdown: r.maxDrawdown.toFixed(2) + '%',
//         sharpeRatio: r.sharpeRatio.toFixed(2)
//       }
//     }));
    
//     const response = {
//       success: true,
//       results: formattedResults,
//       winner: formattedResults[0] // Use formatted result, not raw
//     };
    
//     console.log('\n✅ Backtest complete! Sending results to frontend...');
//     console.log(`Winner: ${formattedResults[0].modelName} with ${formattedResults[0].summary.totalReturnPercent}`);
    
//     res.json(response);
//   } catch (error: any) {
//     console.error('Backtest error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: error.message || 'Backtest failed'
//     });
//   }
// });

app.post('/backtest', async (req, res) => {
  try {
        const forcedMlApiUrl = 'http://localhost:5000/api/v1/price';
    const { 
      symbols = ['SBIN.NS', 'NTPC.NS', 'HCLTECH.NS'], 
      initialCapital = 100000,
            daysBack = 240
    } = req.body || {};
    
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);
    
    console.log(`Starting combined backtest for ${symbols.join(', ')} from ${startDate.toDateString()} to ${endDate.toDateString()}`);
    console.log(`ML endpoint forced to local: ${forcedMlApiUrl}`);
    
    const results = await runCombinedBacktest({
      symbols,
      initialCapital,
      startDate,
      endDate,
            mlApiUrl: forcedMlApiUrl
    });
    
    const formattedResults = results.map(r => ({
      ...r,
      summary: {
        modelName: r.modelName,
        groqModel: r.groqModel,
        initialCapital,
        finalValue: r.finalValue,
        totalReturn: r.totalReturn,
        totalReturnPercent: r.totalReturnPercent.toFixed(2) + '%',
        numberOfTrades: r.numberOfTrades,
        winRate: r.winRate.toFixed(2) + '%',
        maxDrawdown: r.maxDrawdown.toFixed(2) + '%',
        sharpeRatio: r.sharpeRatio.toFixed(2)
      }
    }));
    
    const response = {
      success: true,
      results: formattedResults,
      winner: formattedResults[0]
    };
    
    console.log('\n✅ Backtest complete! Sending results to frontend...');
    console.log(`Winner: ${formattedResults[0].modelName} with ${formattedResults[0].summary.totalReturnPercent}`);
    
    res.json(response);
  } catch (error: any) {
    console.error('Backtest error:', error);
    res.status(500).json({ 
      success: false, 
            error: error.message || 'Backtest failed',
            details: error.details || null
    });
  }
});

// app.use(express.static(path.join(__dirname, 'frontend/frontend/dist')));

// app.get('*', (req, res) => {
//     res.sendFile(path.join(__dirname, 'frontend/frontend/dist/index.html'));
// });


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Trading Agent: http://localhost:${PORT}`);
});