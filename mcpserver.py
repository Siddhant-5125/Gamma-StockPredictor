from fastmcp import FastMCP
from fastmcp.utilities.types import Image
import yfinance as yf
from textblob import TextBlob
import numpy as np
import matplotlib.pyplot as plt
import io
from watchlist import get_watchlist_db

plt.switch_backend('Agg')
# Initialize the MCP Server
mcp = FastMCP("AI Investing Co-Pilot")

# --- HELPER FUNCTIONS (The logic engines) ---

def calculate_rsi(data, window=14):
    """Simple RSI calculation helper."""
    delta = data['Close'].diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=window).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=window).mean()
    rs = gain / loss
    return 100 - (100 / (1 + rs))

# --- MCP TOOLS (The AI uses these) ---

@mcp.tool()
def generate_stock_chart(ticker: str, period: str = "6mo") -> Image:
    """
    Generates a price trend chart for a stock.
    Args:
        ticker: The stock symbol (e.g., RELIANCE.NS, TSLA).
        period: Timeframe (1mo, 3mo, 6mo, 1y, 5y). Default is 6mo.
    """
    # 1. Fetch Data
    stock = yf.Ticker(ticker)
    hist = stock.history(period=period)
    
    if hist.empty:
        return f"Error: No data found for {ticker}. Did you forget .NS for Indian stocks?"

    # 2. Create the Plot
    plt.figure(figsize=(10, 6))
    plt.plot(hist.index, hist['Close'], label='Close Price', color='#007acc', linewidth=2)
    
    # 3. Add "Smart" Moving Averages (Optional visual aid)
    if len(hist) > 50:
        hist['SMA50'] = hist['Close'].rolling(window=50).mean()
        plt.plot(hist.index, hist['SMA50'], label='50-Day Avg (Trend)', color='orange', linestyle='--')

    # 4. Formatting
    plt.title(f"{ticker} Price Trend ({period})")
    plt.xlabel("Date")
    plt.ylabel("Price (INR/USD)")
    plt.grid(True, linestyle=':', alpha=0.6)
    plt.legend()
    
    # 5. Save to Memory Buffer
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight')
    buf.seek(0)
    plt.close() # Clean up memory

    # 6. Return as MCP Image
    return Image(data=buf.read(), format="png")

@mcp.tool()
def get_stock_price(ticker: str) -> str:
    """Get the current stock price for a ticker (e.g., AAPL)."""
    stock = yf.Ticker(ticker)
    price = stock.history(period="1d")['Close'].iloc[-1]
    return f"The current price of {ticker} is ${price:.2f}"

@mcp.tool()
def analyze_market_mood(ticker: str) -> str:
    """
    Analyzes recent news headlines to give a 'Positive' or 'Negative' 
    sentiment score for a specific stock.
    """
    stock = yf.Ticker(ticker)
    news = stock.news
    
    if not news:
        return "No recent news found to analyze mood."
    
    sentiment_scores = []
    for item in news:
        analysis = TextBlob(item['title'])
        sentiment_scores.append(analysis.sentiment.polarity)
    
    avg_score = np.mean(sentiment_scores)
    mood = "POSITIVE" if avg_score > 0 else "NEGATIVE"
    
    return f"Market Mood for {ticker}: {mood} (Score: {avg_score:.2f})"

@mcp.tool()
def get_technical_indicators(ticker: str) -> dict:
    """
    Calculates Moving Averages (SMA) and RSI to see if stock is 
    Overbought (>70) or Oversold (<30).
    """
    stock = yf.Ticker(ticker)
    hist = stock.history(period="1mo")
    
    # Calculate SMA
    sma_20 = hist['Close'].rolling(window=20).mean().iloc[-1]
    
    # Calculate RSI
    hist['RSI'] = calculate_rsi(hist)
    current_rsi = hist['RSI'].iloc[-1]
    
    signal = "HOLD"
    if current_rsi > 70:
        signal = "SELL (Overbought)"
    elif current_rsi < 30:
        signal = "BUY (Oversold)"
        
    return {
        "Ticker": ticker,
        "RSI": round(current_rsi, 2),
        "SMA_20": round(sma_20, 2),
        "AI_Signal": signal
    }

@mcp.tool()
def get_company_fundamentals(ticker: str) -> str:
    """
    Fetches fundamental data (P/E Ratio, Market Cap, 52 Week High/Low) 
    to determine if a stock is undervalued.
    """
    stock = yf.Ticker(ticker)
    info = stock.info
    
    # Safe extraction in case data is missing
    pe_ratio = info.get('trailingPE', 'N/A')
    market_cap = info.get('marketCap', 'N/A')
    high_52 = info.get('fiftyTwoWeekHigh', 'N/A')
    low_52 = info.get('fiftyTwoWeekLow', 'N/A')
    currency = info.get('currency', 'USD')
    
    return (f"Fundamentals for {ticker}:\n"
            f"- P/E Ratio: {pe_ratio}\n"
            f"- Market Cap: {market_cap} {currency}\n"
            f"- 52-Week Range: {low_52} - {high_52}")

@mcp.tool()
def risk_reward_calculator(entry_price: float, stop_loss: float, target_price: float) -> str:
    """
    Calculates the risk-to-reward ratio for a potential trade.
    """
    risk = entry_price - stop_loss
    reward = target_price - entry_price
    
    if risk <= 0:
        return "Invalid Stop Loss: Must be lower than entry price for a long position."
    
    ratio = reward / risk
    return f"Risk: ${risk:.2f} | Reward: ${reward:.2f} | Ratio: 1:{ratio:.2f}"

@mcp.tool()
def get_latest_financial_news(ticker: str) -> str:
    """
    Fetches the top 5 recent news headlines for a stock so the AI 
    can analyze the sentiment itself.
    """
    stock = yf.Ticker(ticker)
    news = stock.news
    
    if not news:
        return "No recent news found."
    
    headlines = [f"- {item['title']} (Source: {item['publisher']})" for item in news[:5]]
    return "\n".join(headlines)

# --- WATCHLIST TOOLS ---

@mcp.tool()
def get_my_watchlist() -> str:
    """
    Returns all stocks currently in the user's watchlist.
    """
    db = get_watchlist_db()
    stocks = db.get_all_stocks()
    
    if not stocks:
        return "Your watchlist is empty. Add stocks using add_to_watchlist tool."
    
    return f"Your Watchlist ({len(stocks)} stocks):\n" + "\n".join([f"- {s}" for s in stocks])

@mcp.tool()
def add_to_watchlist(symbol: str) -> str:
    """
    Add a stock to your watchlist.
    Args:
        symbol: Stock symbol (e.g., TCS.NS, AAPL)
    """
    db = get_watchlist_db()
    result = db.add_stock(symbol)
    return result['message']

@mcp.tool()
def remove_from_watchlist(symbol: str) -> str:
    """
    Remove a stock from your watchlist.
    Args:
        symbol: Stock symbol to remove
    """
    db = get_watchlist_db()
    result = db.remove_stock(symbol)
    return result['message']

@mcp.tool()
def analyze_watchlist_performance() -> str:
    """
    Analyzes the performance of all stocks in your watchlist.
    Shows current price, 1-day change, 1-month change for each stock.
    """
    db = get_watchlist_db()
    stocks = db.get_all_stocks()
    
    if not stocks:
        return "Your watchlist is empty."
    
    results = []
    total_gain = 0
    successful_fetches = 0
    
    for symbol in stocks:
        try:
            stock = yf.Ticker(symbol)
            hist = stock.history(period="1mo")
            
            if hist.empty:
                results.append(f"{symbol}: No data available")
                continue
            
            current_price = hist['Close'].iloc[-1]
            day_change = ((hist['Close'].iloc[-1] - hist['Close'].iloc[-2]) / hist['Close'].iloc[-2]) * 100
            month_change = ((hist['Close'].iloc[-1] - hist['Close'].iloc[0]) / hist['Close'].iloc[0]) * 100
            
            total_gain += month_change
            successful_fetches += 1
            
            results.append(
                f"{symbol}:\n"
                f"  Current: ₹{current_price:.2f}\n"
                f"  1-Day: {day_change:+.2f}%\n"
                f"  1-Month: {month_change:+.2f}%"
            )
        except Exception as e:
            results.append(f"{symbol}: Error fetching data - {str(e)}")
    
    summary = "\n\n".join(results)
    
    if successful_fetches > 0:
        avg_return = total_gain / successful_fetches
        summary += f"\n\n📊 Portfolio Average Return (1-Month): {avg_return:+.2f}%"
    
    return summary

@mcp.tool()
def generate_watchlist_chart() -> Image:
    """
    Generates a comparison chart showing all watchlist stocks' 1-month performance.
    """
    db = get_watchlist_db()
    stocks = db.get_all_stocks()
    
    if not stocks:
        # Return a simple error image
        plt.figure(figsize=(8, 4))
        plt.text(0.5, 0.5, 'Watchlist is empty', ha='center', va='center', fontsize=16)
        plt.axis('off')
        buf = io.BytesIO()
        plt.savefig(buf, format='png', bbox_inches='tight')
        buf.seek(0)
        plt.close()
        return Image(data=buf.read(), format="png")
    
    plt.figure(figsize=(12, 6))
    
    for symbol in stocks:
        try:
            stock = yf.Ticker(symbol)
            hist = stock.history(period="1mo")
            
            if not hist.empty:
                # Normalize to percentage change from start
                normalized = (hist['Close'] / hist['Close'].iloc[0] - 1) * 100
                plt.plot(hist.index, normalized, label=symbol, linewidth=2)
        except Exception as e:
            print(f"Error plotting {symbol}: {e}")
    
    plt.title("Watchlist Performance (1-Month Comparison)")
    plt.xlabel("Date")
    plt.ylabel("Return (%)")
    plt.axhline(y=0, color='gray', linestyle='--', alpha=0.5)
    plt.grid(True, linestyle=':', alpha=0.6)
    plt.legend(loc='best')
    
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight')
    buf.seek(0)
    plt.close()
    
    return Image(data=buf.read(), format="png")

@mcp.tool()
def get_watchlist_recommendations() -> str:
    """
    Analyzes all stocks in watchlist and provides BUY/SELL/HOLD recommendations
    based on RSI and technical indicators.
    """
    db = get_watchlist_db()
    stocks = db.get_all_stocks()
    
    if not stocks:
        return "Your watchlist is empty."
    
    recommendations = []
    
    for symbol in stocks:
        try:
            stock = yf.Ticker(symbol)
            hist = stock.history(period="1mo")
            
            if hist.empty:
                recommendations.append(f"{symbol}: No data available")
                continue
            
            # Calculate RSI
            hist['RSI'] = calculate_rsi(hist)
            current_rsi = hist['RSI'].iloc[-1]
            current_price = hist['Close'].iloc[-1]
            
            signal = "HOLD"
            reason = f"RSI at {current_rsi:.1f}"
            
            if current_rsi > 70:
                signal = "SELL"
                reason = f"Overbought (RSI: {current_rsi:.1f})"
            elif current_rsi < 30:
                signal = "BUY"
                reason = f"Oversold (RSI: {current_rsi:.1f})"
            
            recommendations.append(
                f"{symbol}: {signal}\n"
                f"  Price: ₹{current_price:.2f}\n"
                f"  Reason: {reason}"
            )
        except Exception as e:
            recommendations.append(f"{symbol}: Error - {str(e)}")
    
    return "🎯 Watchlist Recommendations:\n\n" + "\n\n".join(recommendations)

# --- RUN THE SERVER ---
if __name__ == "__main__":
    mcp.run()