import finnhub from "finnhub"
import http from "https"
import { getEMA } from "../trading/ema20.ts"
import { getRSI14 } from "../trading/rsi.ts"
import { getMacd } from "../trading/macd.ts"
import dotenv from "dotenv"

dotenv.config();

const apiKey = process.env.FINHUB_API_KEY 
console.log("Using Finnhub API Key:", apiKey)
const fc = new finnhub.DefaultApi(apiKey)

// Helper function to fetch from Yahoo Finance (free, no API key needed)
async function getYahooFinanceData(symbol: string, period1: number, period2: number) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${period1}&period2=${period2}&interval=1d`;
    
    const response = await fetch(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0'
        }
    });
    
    const data = await response.json();
    
    if (data.chart.error) {
        throw new Error(`Yahoo Finance Error: ${data.chart.error.description}`);
    }
    
    const result = data.chart.result[0];
    const timestamps = result.timestamp;
    const quotes = result.indicators.quote[0];
    
    return {
        timestamps,
        open: quotes.open,
        high: quotes.high,
        low: quotes.low,
        close: quotes.close,
        volume: quotes.volume
    };
}

export async function getCurrentPrice(symbol: string): Promise<number> {
    // Use Yahoo Finance for Indian stocks
    const isIndianStock = symbol.endsWith('.NS') || symbol.endsWith('.BO');
    
    if (isIndianStock) {
        const now = Math.floor(Date.now() / 1000);
        const yesterday = now - (2 * 24 * 60 * 60); // Get last 2 days
        
        const data = await getYahooFinanceData(symbol, yesterday, now);
        
        // Get the most recent non-null close price
        for (let i = data.close.length - 1; i >= 0; i--) {
            if (data.close[i] !== null) {
                return data.close[i];
            }
        }
        
        throw new Error(`No current price data available for ${symbol}`);
    }
    
    // Use Finnhub for US stocks
    return new Promise((resolve, reject) => {
        fc.quote(symbol, (error, data, response) => {
            if (error) {
                reject(error);
            } else {
                resolve(data.c);
            }
        });
    });
}

export async function getCompanyNews(symbol: string, p0: string, p1: string | undefined){
    fc.companyNews("AAPL", "2024-01-01", Date.now(), (error, data, response) => {
        console.log(data)
    })
}

const apiKey2 = process.env.TWELVEDATA_API_KEY
export async function getHistoricalData(symbol: string, interval: string = '1month', outputsize: number = 500) {
    // Check if it's an Indian stock or any stock with exchange suffix
    const isIndianStock = symbol.endsWith('.NS') || symbol.endsWith('.BO');
    const hasExchangeSuffix = symbol.includes('.');
    
    // Use Yahoo Finance for Indian stocks or stocks with exchange suffix
    if (isIndianStock || hasExchangeSuffix) {
        console.log(`Fetching data for ${symbol} from Yahoo Finance (free API)`);
        
        // Calculate date range based on outputsize
        const now = Math.floor(Date.now() / 1000);
        const daysBack = outputsize; // Approximate days
        const period1 = now - (daysBack * 24 * 60 * 60);
        
        const yahooData = await getYahooFinanceData(symbol, period1, now);
        
        // Filter out null values and format data
        const validIndices = yahooData.close
            .map((close: number | null, i: number) => close !== null ? i : -1)
            .filter((i: number) => i !== -1);
        
        const prices = validIndices.map((i: number) => yahooData.close[i]);
        const dates = validIndices.map((i: number) => {
            const date = new Date(yahooData.timestamps[i] * 1000);
            return date.toISOString().split('T')[0];
        });
        
        const rawData = validIndices.map((i: number) => ({
            datetime: new Date(yahooData.timestamps[i] * 1000).toISOString().split('T')[0],
            open: yahooData.open[i]?.toString() || '0',
            high: yahooData.high[i]?.toString() || '0',
            low: yahooData.low[i]?.toString() || '0',
            close: yahooData.close[i]?.toString() || '0',
            volume: yahooData.volume[i]?.toString() || '0'
        }));
        
        return {
            prices,
            dates,
            rawData
        };
    }
    
    // Use Twelve Data for US stocks (original logic)
    let tickerSymbol = symbol;
    let exchange = '';
    
    // Build URL with exchange parameter if needed
    let url = `https://api.twelvedata.com/time_series?apikey=${apiKey2}&symbol=${tickerSymbol}&interval=${interval}&outputsize=${outputsize}`;
    if (exchange) {
        url += `&exchange=${exchange}`;
    }
    
    console.log(`Fetching data for ${symbol} from Twelve Data API`);
    
    const response = await fetch(url);
    const data: any = await response.json();
    
    if (data.status === 'error') {
        throw new Error(`Twelve Data API Error: ${data.message}`);
    }

    const prices = data.values.reverse().map((v: any) => parseFloat(v.close));
    
    return {
        prices,
        dates: data.values.reverse().map((v: any) => v.datetime),
        rawData: data.values
    };
}

export async function getIndicators(symbol: string) {
    const { prices } = await getHistoricalData(symbol, '1month', 500);
    
    const ema20 = getEMA(prices, 20);
    const rsi14 = getRSI14(prices);
    const macd = getMacd(prices);
    
    return {
        currentPrice: prices[prices.length - 1],
        ema20: ema20[ema20.length - 1],
        rsi14: rsi14[rsi14.length - 1],
        macd: macd[macd.length - 1],
        fullData: {
            ema20,
            rsi14,
            macd,
            prices
        }
    };
}

export async function getMarketAnalysis(symbol: string) {
    const [currentPrice, indicators, news] = await Promise.all([
        getCurrentPrice(symbol),
        getIndicators(symbol),
        getCompanyNews(symbol, "2025-12-01", new Date().toISOString().split('T')[0])
    ]);
    
    return {
        symbol,
        currentPrice,
        indicators: {
            ema20: indicators.ema20,
            rsi14: indicators.rsi14,
            macd: indicators.macd
        },
        news,
        analysis: generateAnalysis(currentPrice, indicators)
    };
}

function generateAnalysis(currentPrice: number, indicators: any) {
    const signals = [];
    
    if (indicators.rsi14 < 30) {
        signals.push("RSI oversold - potential BUY signal");
    } else if (indicators.rsi14 > 70) {
        signals.push("RSI overbought - potential SELL signal");
    }
    
    if (currentPrice > indicators.ema20) {
        signals.push("Price above EMA20 - bullish trend");
    } else {
        signals.push("Price below EMA20 - bearish trend");
    }
    
    if (indicators.macd > 0) {
        signals.push("MACD positive - bullish momentum");
    } else {
        signals.push("MACD negative - bearish momentum");
    }
    
    return signals;
}