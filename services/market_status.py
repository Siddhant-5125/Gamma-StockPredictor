# services/market_status.py - Market Health Dashboard Analyzer
import yfinance as yf
from datetime import datetime, timedelta


class MarketStatusAnalyzer:
    """
    Analyze Indian stock market health and provide beginner-friendly insights.
    Uses a 'Weather Report' analogy to explain market conditions.
    """
    
    def __init__(self):
        """Initialize Market Status Analyzer"""
        # Indian Market Indices
        self.indices = {
            'nifty50': '^NSEI',
            'india_vix': '^INDIAVIX',
            'nifty_bank': '^NSEBANK',
            'nifty_it': '^CNXIT',
            'nifty_auto': '^CNXAUTO'
        }
        
        # Top 10 Nifty 50 heavyweight stocks (by market cap)
        self.nifty_heavyweights = [
            'RELIANCE.NS',   # Reliance Industries
            'TCS.NS',        # TCS
            'HDFCBANK.NS',   # HDFC Bank
            'INFY.NS',       # Infosys
            'ICICIBANK.NS',  # ICICI Bank
            'HINDUNILVR.NS', # Hindustan Unilever
            'ITC.NS',        # ITC
            'SBIN.NS',       # SBI
            'BHARTIARTL.NS', # Bharti Airtel
            'KOTAKBANK.NS'   # Kotak Bank
        ]
    
    def fetch_index_data(self, symbol, period='5d'):
        """
        Fetch index data from yfinance with fallback periods.
        
        Args:
            symbol: Index symbol (e.g., '^NSEI')
            period: Time period for historical data (default 5d for better reliability)
        
        Returns:
            dict: {'current_price': float, 'change_percent': float, 'data': DataFrame}
        """
        # Try multiple periods in case of market closure or data issues
        fallback_periods = ['5d', '1mo', '3mo']
        
        for attempt_period in fallback_periods:
            try:
                ticker = yf.Ticker(symbol)
                hist = ticker.history(period=attempt_period)
                
                if hist.empty or len(hist) < 2:
                    continue
                
                current_price = hist['Close'].iloc[-1]
                previous_close = hist['Close'].iloc[-2]
                change_percent = ((current_price - previous_close) / previous_close) * 100
                
                return {
                    'current_price': round(current_price, 2),
                    'change_percent': round(change_percent, 2),
                    'data': hist,
                    'last_updated': hist.index[-1].strftime('%Y-%m-%d %H:%M:%S')
                }
            except Exception as e:
                if attempt_period == fallback_periods[-1]:
                    print(f"   ⚠️  Failed to fetch {symbol} after all attempts: {str(e)[:50]}")
                continue
        
        return None
    
    def calculate_market_breadth(self):
        """
        Calculate market breadth by checking how many top stocks are positive.
        
        Returns:
            dict: {'positive_count': int, 'total_count': int, 'summary': str, 'ratio': str}
        """
        try:
            positive_count = 0
            total_count = 0
            
            for ticker in self.nifty_heavyweights:
                try:
                    data = self.fetch_index_data(ticker, period='5d')
                    if data and data['change_percent'] is not None:
                        total_count += 1
                        if data['change_percent'] > 0:
                            positive_count += 1
                except:
                    continue
            
            if total_count == 0:
                return {
                    'positive_count': 0,
                    'total_count': 0,
                    'summary': 'Unknown',
                    'ratio': 'Data unavailable'
                }
            
            # Determine breadth summary
            ratio = positive_count / total_count
            if ratio >= 0.7:
                summary = 'Strong Positive'
            elif ratio >= 0.5:
                summary = 'Positive'
            elif ratio >= 0.3:
                summary = 'Negative'
            else:
                summary = 'Strong Negative'
            
            return {
                'positive_count': positive_count,
                'total_count': total_count,
                'summary': summary,
                'ratio': f"{positive_count} out of {total_count} top stocks are Green"
            }
            
        except Exception as e:
            return {
                'positive_count': 0,
                'total_count': 0,
                'summary': 'Unknown',
                'ratio': f'Error: {str(e)[:30]}'
            }
    
    def determine_market_weather(self, nifty_change, vix_level):
        """
        Determine market weather based on Nifty performance and VIX level.
        
        Args:
            nifty_change: Nifty 50 percentage change
            vix_level: Current VIX value
        
        Returns:
            dict: Weather condition with emoji, summary, and beginner tip
        """
        # Weather Logic
        if nifty_change > 0 and vix_level < 15:
            # Sunny: Market up + Low volatility
            return {
                'condition': 'Sunny',
                'emoji': '☀️',
                'summary': 'Clear skies! The market is trending up and volatility is low.',
                'beginner_tip': 'Great conditions for long-term investments. Look for quality stocks.'
            }
        
        elif (nifty_change < -0.5) or (vix_level > 20):
            # Stormy: Market down significantly OR high volatility
            return {
                'condition': 'Stormy',
                'emoji': '⛈️',
                'summary': 'High turbulence detected! Markets are volatile and risky.',
                'beginner_tip': 'Stay safe and avoid risky trades. Consider waiting for calmer conditions.'
            }
        
        elif (-0.3 <= nifty_change <= 0.3) or (15 <= vix_level <= 20):
            # Cloudy: Flat market OR moderate volatility
            return {
                'condition': 'Cloudy',
                'emoji': '☁️',
                'summary': 'Visibility is low. The market is undecided and choppy.',
                'beginner_tip': 'Proceed with caution. Wait for clearer signals before making big moves.'
            }
        
        else:
            # Default to Cloudy for edge cases
            return {
                'condition': 'Cloudy',
                'emoji': '☁️',
                'summary': 'Mixed signals in the market. Exercise caution.',
                'beginner_tip': 'Monitor the market closely before taking positions.'
            }
    
    def analyze_sector_performance(self, bank_data, it_data, auto_data):
        """
        Identify top performing and lagging sectors.
        
        Args:
            bank_data: Nifty Bank data dict
            it_data: Nifty IT data dict
            auto_data: Nifty Auto data dict
        
        Returns:
            dict: Top and lagging sectors
        """
        try:
            sectors = []
            
            if bank_data:
                sectors.append(('Nifty Bank', bank_data['change_percent']))
            if it_data:
                sectors.append(('Nifty IT', it_data['change_percent']))
            if auto_data:
                sectors.append(('Nifty Auto', auto_data['change_percent']))
            
            if not sectors:
                return {
                    'top_sector': 'Data unavailable',
                    'lagging_sector': 'Data unavailable'
                }
            
            # Sort by performance
            sectors.sort(key=lambda x: x[1], reverse=True)
            
            top_sector = f"{sectors[0][0]} ({sectors[0][1]:+.1f}%)"
            lagging_sector = f"{sectors[-1][0]} ({sectors[-1][1]:+.1f}%)"
            
            return {
                'top_sector': top_sector,
                'lagging_sector': lagging_sector
            }
            
        except Exception as e:
            return {
                'top_sector': 'Error',
                'lagging_sector': 'Error'
            }
    
    def get_market_health(self):
        """
        Get comprehensive market health analysis.
        
        Returns:
            dict: Complete market status with weather analogy, sectors, and breadth
        """
        print("\n🔍 Fetching Indian Market Data...\n")
        
        # Step 1: Fetch all indices
        print("   📊 Fetching indices...")
        nifty_data = self.fetch_index_data(self.indices['nifty50'])
        vix_data = self.fetch_index_data(self.indices['india_vix'])
        bank_data = self.fetch_index_data(self.indices['nifty_bank'])
        it_data = self.fetch_index_data(self.indices['nifty_it'])
        auto_data = self.fetch_index_data(self.indices['nifty_auto'])
        
        # Handle data failures
        if not nifty_data or not vix_data:
            return {
                'market_status': 'Unknown',
                'error': 'Failed to fetch critical market data',
                'message': 'Please check your internet connection or try again later.'
            }
        
        # Step 2: Calculate market breadth
        print("   🎯 Calculating market breadth...")
        breadth = self.calculate_market_breadth()
        
        # Step 3: Determine market weather
        print("   🌤️  Analyzing market weather...")
        weather = self.determine_market_weather(
            nifty_data['change_percent'],
            vix_data['current_price']
        )
        
        # Step 4: Sector performance
        print("   🏢 Analyzing sector performance...")
        sectors = self.analyze_sector_performance(bank_data, it_data, auto_data)
        
        # Determine overall market status
        nifty_change = nifty_data['change_percent']
        if nifty_change > 0.5:
            market_status = 'Bullish'
        elif nifty_change < -0.5:
            market_status = 'Bearish'
        else:
            market_status = 'Neutral'
        
        # Determine Nifty trend
        if nifty_change > 0:
            trend = 'UP'
        elif nifty_change < 0:
            trend = 'DOWN'
        else:
            trend = 'FLAT'
        
        # Build final output
        result = {
            'market_status': market_status,
            'nifty50': {
                'current_price': nifty_data['current_price'],
                'change_percent': nifty_data['change_percent'],
                'trend': trend
            },
            'india_vix': {
                'current_level': vix_data['current_price'],
                'change_percent': vix_data['change_percent'],
                'interpretation': 'Low' if vix_data['current_price'] < 15 else 'High' if vix_data['current_price'] > 20 else 'Moderate'
            },
            'market_weather': weather,
            'sector_performance': sectors,
            'market_breadth': breadth,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        
        print("   ✅ Analysis complete!\n")
        return result
    
    def get_market_summary_text(self, health_data):
        """
        Generate a human-readable market summary.
        
        Args:
            health_data: Output from get_market_health()
        
        Returns:
            str: Formatted summary text
        """
        if 'error' in health_data:
            return f"\n❌ Error: {health_data['error']}\n{health_data.get('message', '')}\n"
        
        weather = health_data['market_weather']
        nifty = health_data['nifty50']
        breadth = health_data['market_breadth']
        sectors = health_data['sector_performance']
        vix = health_data['india_vix']
        
        summary = f"""
╔══════════════════════════════════════════════════════════════════════╗
║              📊 INDIAN MARKET HEALTH DASHBOARD 📊                   ║
╚══════════════════════════════════════════════════════════════════════╝

📅 Timestamp: {health_data['timestamp']}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌡️  MARKET WEATHER: {weather['emoji']} {weather['condition'].upper()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   {weather['summary']}
   
   💡 Beginner Tip: {weather['beginner_tip']}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📈 NIFTY 50 INDEX
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   Current Price:    ₹{nifty['current_price']:,.2f}
   Change:           {nifty['change_percent']:+.2f}%
   Trend:            {nifty['trend']} {'📈' if nifty['trend'] == 'UP' else '📉' if nifty['trend'] == 'DOWN' else '➡️'}
   Market Status:    {health_data['market_status']}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
😨 FEAR GAUGE (India VIX)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   VIX Level:        {vix['current_level']:.2f}
   Volatility:       {vix['interpretation']}
   Change:           {vix['change_percent']:+.2f}%

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🏢 SECTOR PERFORMANCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   🏆 Top Performer:     {sectors['top_sector']}
   📉 Lagging:           {sectors['lagging_sector']}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚖️  MARKET BREADTH (The Tug of War)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   Sentiment:        {breadth['summary']}
   Green vs Red:     {breadth['ratio']}

══════════════════════════════════════════════════════════════════════════
"""
        return summary
