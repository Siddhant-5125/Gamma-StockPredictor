const originalFetch = window.fetch;

// Helper to generate some dummy historical data
const generateHistory = (symbol, days = 30) => {
  const data = [];
  let price = 1000 + Math.random() * 500;
  const now = new Date();
  for (let i = days; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const change = (Math.random() - 0.5) * 50;
    const open = price;
    const close = price + change;
    const high = Math.max(open, close) + Math.random() * 20;
    const low = Math.min(open, close) - Math.random() * 20;
    data.push({
      timestamp: d.toISOString(),
      open,
      high,
      low,
      close,
      volume: Math.floor(Math.random() * 1000000)
    });
    price = close;
  }
  return data;
};

// Mock data structures
const mocks = {
  liveMarkets: {
    success: true,
    stocks: [
      { symbol: "RELIANCE", name: "Reliance Industries", price: 2800.5, change: 15.2, change_percent: 0.54, volume: 1000000, high: 2820.0, low: 2790.0, open: 2800.0, bse_code: "500325", yahoo_symbol: "RELIANCE.NS" },
      { symbol: "TCS", name: "Tata Consultancy Services", price: 3900.0, change: -20.0, change_percent: -0.51, volume: 800000, high: 3930.0, low: 3890.0, open: 3920.0, bse_code: "532540", yahoo_symbol: "TCS.NS" },
      { symbol: "HDFCBANK", name: "HDFC Bank", price: 1450.0, change: 5.0, change_percent: 0.34, volume: 1200000, high: 1460.0, low: 1445.0, open: 1450.0, bse_code: "500180", yahoo_symbol: "HDFCBANK.NS" },
      { symbol: "INFY", name: "Infosys", price: 1500.0, change: 10.0, change_percent: 0.67, volume: 900000, high: 1510.0, low: 1490.0, open: 1495.0, bse_code: "500209", yahoo_symbol: "INFY.NS" },
      { symbol: "ICICIBANK", name: "ICICI Bank", price: 1050.0, change: 8.0, change_percent: 0.76, volume: 1100000, high: 1060.0, low: 1040.0, open: 1045.0, bse_code: "532174", yahoo_symbol: "ICICIBANK.NS" },
      { symbol: "SBIN", name: "State Bank of India", price: 750.0, change: -2.5, change_percent: -0.33, volume: 2000000, high: 760.0, low: 745.0, open: 755.0, bse_code: "500112", yahoo_symbol: "SBIN.NS" },
      { symbol: "WIPRO", name: "Wipro", price: 450.0, change: 1.5, change_percent: 0.33, volume: 1500000, high: 455.0, low: 445.0, open: 448.0, bse_code: "507685", yahoo_symbol: "WIPRO.NS" },
      { symbol: "NTPC", name: "NTPC", price: 350.0, change: 4.0, change_percent: 1.15, volume: 3000000, high: 355.0, low: 345.0, open: 348.0, bse_code: "532555", yahoo_symbol: "NTPC.NS" },
      { symbol: "HCLTECH", name: "HCL Technologies", price: 1350.0, change: -5.0, change_percent: -0.37, volume: 900000, high: 1360.0, low: 1340.0, open: 1355.0, bse_code: "532281", yahoo_symbol: "HCLTECH.NS" }
    ]
  },
  newsTrends: {
    data: {
      investment_recommendation: { action: "BUY", reasoning: "Strong technical breakouts and positive global cues." },
      sentiment_score: 0.65,
      overall_market_sentiment: "Bullish",
      sectors_impacted: [
        { sector: "Technology (IT)", impact: "Positive", reason: "AI growth and rate cuts." },
        { sector: "Banking", impact: "Neutral", reason: "Stable margins." },
        { sector: "Energy", impact: "Negative", reason: "Falling oil prices." }
      ],
      top_opportunities: [
        { opportunity: "AI Driven Tech", why: "Massive capital inflows", potential_stocks: ["TCS", "INFY"] },
        { opportunity: "Green Energy", why: "Government subsidies", potential_stocks: ["RELIANCE", "NTPC"] }
      ],
      news_impact_examples: [
        { news_headline: "RBI keeps rates unchanged", impact_on_market: "Positive: Rate sensitive stocks rally", affected_stocks: ["HDFCBANK", "ICICIBANK"], url: "#" },
        { news_headline: "Tech giants report stellar Q4", impact_on_market: "Positive: IT sector boom", affected_stocks: ["TCS", "INFY"], url: "#" },
        { news_headline: "Global supply chain issues ease", impact_on_market: "Neutral: Manufacturing stabilizes", affected_stocks: ["RELIANCE"], url: "#" }
      ]
    }
  },
  marketStatus: {
    india_vix: { change_percent: -2.5, current_level: 14.5, interpretation: "Low Volatility - Stable Market" },
    market_breadth: { positive_count: 35, total_count: 50, ratio: "2.33", summary: "Strong Advance" },
    market_status: "OPEN",
    market_weather: { condition: "Sunny", summary: "Bulls are in control with broad-based buying across major sectors.", beginner_tip: "Good time to hold and let profits run, but maintain strict stop losses." },
    nifty50: { current_price: 22500.5, change_percent: 1.2, trend: "BULLISH" },
    sector_performance: { top_sector: "IT & Software", lagging_sector: "Metals & Mining" },
    timestamp: new Date().toISOString()
  },
  analyze: {
    technical_analysis: {
      trend: "Bullish",
      support: 1400.0,
      resistance: 1500.0,
      rsi: 65.5,
      macd: "Buy",
      moving_averages: "Bullish Crossover"
    },
    sentiment_analysis: {
      score: 0.8,
      label: "Positive",
      summary: "Recent earnings report was very strong, institutions are accumulating."
    },
    prediction: {
      target_price: 1550.0,
      confidence: 85,
      timeframe: "1 Month",
      reasoning: "Technical breakout supported by strong fundamentals and positive sector momentum."
    }
  },
  riskReward: {
    analyzed_count: 50,
    criteria: { risk_tolerance: "medium", investment_per_stock: 10000 },
    top_opportunities: [
      { ticker: "RELIANCE.NS", opportunity_score: 8.5, potential_profit_amount: 2500, investment_amount: 10000, potential_loss_amount: 500, current_price: 2800.0, target_price: 3500.0, stop_loss_price: 2660.0, risk_reward_ratio: 5.0, shares_purchasable: 3, data_period_days: 14, atr_value: 45.5 },
      { ticker: "TCS.NS", opportunity_score: 8.2, potential_profit_amount: 2000, investment_amount: 10000, potential_loss_amount: 400, current_price: 3900.0, target_price: 4680.0, stop_loss_price: 3744.0, risk_reward_ratio: 5.0, shares_purchasable: 2, data_period_days: 14, atr_value: 50.2 },
      { ticker: "HDFCBANK.NS", opportunity_score: 7.9, potential_profit_amount: 1800, investment_amount: 10000, potential_loss_amount: 450, current_price: 1450.0, target_price: 1711.0, stop_loss_price: 1384.0, risk_reward_ratio: 4.0, shares_purchasable: 6, data_period_days: 14, atr_value: 20.1 },
      { ticker: "INFY.NS", opportunity_score: 7.5, potential_profit_amount: 2200, investment_amount: 10000, potential_loss_amount: 600, current_price: 1500.0, target_price: 1830.0, stop_loss_price: 1410.0, risk_reward_ratio: 3.6, shares_purchasable: 6, data_period_days: 14, atr_value: 25.5 },
      { ticker: "ICICIBANK.NS", opportunity_score: 7.1, potential_profit_amount: 1500, investment_amount: 10000, potential_loss_amount: 500, current_price: 1050.0, target_price: 1207.5, stop_loss_price: 997.5, risk_reward_ratio: 3.0, shares_purchasable: 9, data_period_days: 14, atr_value: 15.3 }
    ],
    all_opportunities: []
  },
  backtest: {
    success: true,
    results: [
      {
        modelName: "GPT-4o Trading Agent",
        groqModel: "gpt-4o",
        finalValue: 125000,
        totalReturn: 25000,
        totalReturnPercent: 25.0,
        numberOfTrades: 15,
        winRate: 65.0,
        maxDrawdown: 5.2,
        sharpeRatio: 1.8,
        isMLModel: false,
        dailyPortfolioValues: Array.from({length: 60}).map((_, i) => ({ date: new Date(Date.now() - (60 - i) * 86400000).toISOString(), value: 100000 + (i * 400) + (Math.random() * 2000) })),
        trades: [
          { date: new Date().toISOString(), action: "BUY", ticker: "TCS.NS", quantity: 10, price: 3800, pnl: 0, pnlPercent: 0, signal: "UP", confidence: 0.85 },
          { date: new Date(Date.now() - 86400000).toISOString(), action: "SELL", ticker: "INFY.NS", quantity: 15, price: 1550, pnl: 750, pnlPercent: 5.0, signal: "DOWN", confidence: 0.90 }
        ]
      },
      {
        modelName: "Llama 3.1 Trading Agent",
        groqModel: "llama-3",
        finalValue: 115000,
        totalReturn: 15000,
        totalReturnPercent: 15.0,
        numberOfTrades: 20,
        winRate: 55.0,
        maxDrawdown: 8.2,
        sharpeRatio: 1.2,
        isMLModel: false,
        dailyPortfolioValues: Array.from({length: 60}).map((_, i) => ({ date: new Date(Date.now() - (60 - i) * 86400000).toISOString(), value: 100000 + (i * 250) + (Math.random() * 3000) })),
        trades: [
          { date: new Date().toISOString(), action: "BUY", ticker: "RELIANCE.NS", quantity: 5, price: 2750, pnl: 0, pnlPercent: 0, signal: "UP", confidence: 0.75 }
        ]
      }
    ],
    winner: null // will be set dynamically if needed, but the UI calculates it anyway if missing
  }
};

let watchlistStocks = ["RELIANCE", "TCS"];

window.fetch = async (...args) => {
  const [resource, config] = args;
  const url = typeof resource === 'string' ? resource : resource.url;
  
  // Only intercept localhost API calls
  if (url.includes('localhost:5000') || url.includes('localhost:3000')) {
    const method = config?.method?.toUpperCase() || 'GET';
    
    // Helper to create a mock response
    const mockResponse = (data) => new Promise(resolve => 
      setTimeout(() => resolve(new Response(JSON.stringify(data), { status: 200, statusText: 'OK', headers: { 'Content-Type': 'application/json' } })), 500)
    );

    console.log(`[Mock API] Intercepted ${method} ${url}`);

    if (url.includes('/markets/live')) {
      return mockResponse(mocks.liveMarkets);
    }
    
    if (url.includes('/api/v1/news-trends')) {
      return mockResponse(mocks.newsTrends);
    }

    if (url.includes('/watchlist')) {
      if (url.includes('/clear')) {
        watchlistStocks = [];
        return mockResponse({ success: true });
      }
      if (method === 'GET') {
        return mockResponse({ success: true, stocks: watchlistStocks });
      }
      if (method === 'POST') {
        const body = JSON.parse(config.body);
        if (body.symbol && !watchlistStocks.includes(body.symbol)) {
          watchlistStocks.push(body.symbol);
        }
        return mockResponse({ success: true });
      }
      if (method === 'DELETE') {
        const symbol = url.split('/').pop();
        watchlistStocks = watchlistStocks.filter(s => s !== symbol);
        return mockResponse({ success: true });
      }
    }

    if (url.includes('/api/v1/analyze')) {
      return mockResponse(mocks.analyze);
    }

    if (url.includes('/api/v1/risk-reward/best-opportunities')) {
      return mockResponse(mocks.riskReward);
    }

    if (url.includes('/api/v1/market-status')) {
      return mockResponse(mocks.marketStatus);
    }

    if (url.includes('/markets/history/')) {
      const symbol = url.split('/markets/history/')[1].split('?')[0];
      return mockResponse({ success: true, data: generateHistory(symbol, 60) });
    }

    if (url.includes('/backtest')) {
      return mockResponse(mocks.backtest);
    }
    
    console.warn(`[Mock API] Unhandled endpoint: ${url}`);
    return mockResponse({ success: false, error: 'Endpoint not mocked' });
  }

  // Fallback to original fetch for all other requests
  return originalFetch(...args);
};

console.log('[Mock API] Interceptor initialized. All backend calls will use dummy data.');
