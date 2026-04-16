export const tools = [
    {
        type: "function",
        function: {
            name: "createPosition",
            description: "Buy shares of a stock to create or add to a position. Use this when technical indicators suggest a BUY signal (e.g., RSI < 30, price below EMA20, bullish MACD crossover).",
            parameters: {
                type: "object",
                properties: {
                    symbol: {
                        type: "string",
                        description: "The stock ticker symbol (e.g., 'AAPL', 'NVDA', 'TSLA')"
                    },
                    quantity: {
                        type: "integer",
                        description: "Number of shares to buy (must be positive integer)",
                        minimum: 1
                    },
                    reason: {
                        type: "string",
                        description: "Brief explanation of why you're buying based on technical analysis (e.g., 'RSI oversold at 25, price crossed above EMA20')"
                    }
                },
                required: ["symbol", "quantity", "reason"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "closePosition",
            description: "Sell shares of a stock to close or reduce a position. Use this when technical indicators suggest a SELL signal (e.g., RSI > 70, price above EMA20 resistance, bearish MACD crossover) or to take profits/cut losses.",
            parameters: {
                type: "object",
                properties: {
                    symbol: {
                        type: "string",
                        description: "The stock ticker symbol (e.g., 'AAPL', 'NVDA', 'TSLA')"
                    },
                    quantity: {
                        type: "integer",
                        description: "Number of shares to sell (must be positive integer and not exceed current position)",
                        minimum: 1
                    },
                    reason: {
                        type: "string",
                        description: "Brief explanation of why you're selling based on technical analysis (e.g., 'RSI overbought at 75, taking profits')"
                    }
                },
                required: ["symbol", "quantity", "reason"]
            }
        }
    }
];