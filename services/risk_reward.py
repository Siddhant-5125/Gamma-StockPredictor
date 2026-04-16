# services/risk_reward.py - Risk-Reward Calculator for Stock Investments
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta


class RiskRewardCalculator:
    """
    Calculate potential profit and loss for stock investments based on market volatility.
    Helps beginner traders understand risk-reward before placing trades.
    """
    
    def __init__(self):
        """Initialize the Risk-Reward Calculator"""
        self.risk_multipliers = {
            'low': {'stop_loss': 1.0, 'target': 1.5},
            'medium': {'stop_loss': 1.5, 'target': 2.0},
            'high': {'stop_loss': 2.0, 'target': 3.0}
        }
    
    def calculate_atr(self, df, period=14):
        """
        Calculate Average True Range (ATR) - a measure of volatility.
        
        Args:
            df: DataFrame with 'High', 'Low', 'Close' columns
            period: Lookback period (default 14 days)
        
        Returns:
            float: Average True Range value or None if insufficient data
        """
        if len(df) < period:
            return None
        
        high = df['High']
        low = df['Low']
        close = df['Close']
        
        # True Range calculation
        tr1 = high - low
        tr2 = abs(high - close.shift())
        tr3 = abs(low - close.shift())
        
        true_range = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
        atr = true_range.rolling(window=period).mean().iloc[-1]
        
        # Check if ATR is NaN
        if pd.isna(atr):
            return None
        
        return atr
    
    def fetch_stock_data(self, ticker, days=60):
        """
        Fetch stock price and historical data using yfinance.
        
        Args:
            ticker: Stock ticker symbol (e.g., 'RELIANCE.NS')
            days: Number of days of historical data (default 60 for ATR calculation)
        
        Returns:
            tuple: (current_price, historical_dataframe)
        
        Raises:
            ValueError: If ticker is invalid or data cannot be fetched
        """
        try:
            stock = yf.Ticker(ticker)
            
            # Fetch historical data with extra buffer
            end_date = datetime.now()
            start_date = end_date - timedelta(days=days + 10)  # Extra buffer
            
            hist = stock.history(start=start_date, end=end_date)
            
            if hist.empty:
                raise ValueError(f"No data available for ticker: {ticker}")
            
            # Get current price (latest close)
            current_price = hist['Close'].iloc[-1]
            
            return current_price, hist
            
        except Exception as e:
            raise ValueError(f"Failed to fetch data for {ticker}: {str(e)}")
    
    def calculate_risk_reward(self, ticker, investment_amount, risk_tolerance='medium'):
        """
        Calculate risk-reward metrics for a stock investment.
        
        Args:
            ticker: Stock ticker symbol (e.g., 'TATASTEEL.NS', 'RELIANCE.NS')
            investment_amount: Amount to invest (in currency)
            risk_tolerance: 'low', 'medium', or 'high' (default: 'medium')
        
        Returns:
            dict: Risk-reward analysis including profit/loss projections
        """
        # Validate risk tolerance
        risk_tolerance = risk_tolerance.lower()
        if risk_tolerance not in self.risk_multipliers:
            raise ValueError(f"Invalid risk_tolerance: {risk_tolerance}. Must be 'low', 'medium', or 'high'")
        
        # Step 1: Fetch Data (60 days for sufficient ATR calculation)
        current_price, hist_data = self.fetch_stock_data(ticker, days=60)
        
        # Step 2: Calculate Volatility (ATR)
        atr = self.calculate_atr(hist_data, period=14)
        
        # Check if ATR calculation failed
        if atr is None or pd.isna(atr):
            raise ValueError(f"Insufficient data to calculate ATR for {ticker}. Need at least 14 trading days.")
        
        # Step 3: Define Levels based on risk_tolerance
        multipliers = self.risk_multipliers[risk_tolerance]
        stop_loss_price = current_price - (multipliers['stop_loss'] * atr)
        target_price = current_price + (multipliers['target'] * atr)
        
        # Step 4: Compute Financials
        shares_purchasable = int(investment_amount / current_price)
        
        # Guard against zero shares
        if shares_purchasable == 0:
            raise ValueError(f"Investment amount too low. Cannot purchase any shares of {ticker} at ₹{current_price:.2f}")
        
        # Calculate potential loss and profit
        potential_loss_amount = (current_price - stop_loss_price) * shares_purchasable
        potential_profit_amount = (target_price - current_price) * shares_purchasable
        
        # Risk-Reward Ratio
        if potential_loss_amount > 0:
            ratio_value = potential_profit_amount / potential_loss_amount
            risk_reward_ratio = f"1:{ratio_value:.1f}"
        else:
            risk_reward_ratio = "N/A"
        
        # Build output dictionary
        result = {
            "ticker": ticker,
            "current_price": round(current_price, 2),
            "investment_amount": investment_amount,
            "risk_tolerance": risk_tolerance,
            "shares_purchasable": shares_purchasable,
            "stop_loss_price": round(stop_loss_price, 2),
            "target_price": round(target_price, 2),
            "potential_loss_amount": round(potential_loss_amount, 2),
            "potential_profit_amount": round(potential_profit_amount, 2),
            "risk_reward_ratio": risk_reward_ratio,
            "atr_value": round(atr, 2),  # Extra info for transparency
            "data_period_days": 60  # Updated to reflect actual data fetch period
        }
        
        return result
    
    def find_best_opportunities(self, tickers, investment_amount, risk_tolerance='medium', top_n=5):
        """
        Analyze multiple stocks and find the best investment opportunities.
        
        Args:
            tickers: List of stock ticker symbols (e.g., ['RELIANCE.NS', 'TCS.NS', ...])
            investment_amount: Amount to invest per stock (in currency)
            risk_tolerance: 'low', 'medium', or 'high' (default: 'medium')
            top_n: Number of top opportunities to return (default: 5)
        
        Returns:
            dict: {
                'analyzed_count': int,
                'failed_count': int,
                'top_opportunities': [list of result dicts sorted by score],
                'failed_tickers': [list of tickers that failed]
            }
        """
        results = []
        failed = []
        
        print(f"\n🔍 Analyzing {len(tickers)} stocks for best opportunities...\n")
        
        for i, ticker in enumerate(tickers, 1):
            try:
                print(f"   [{i}/{len(tickers)}] Analyzing {ticker}...", end=' ')
                result = self.calculate_risk_reward(ticker, investment_amount, risk_tolerance)
                
                # Calculate opportunity score (combination of R:R ratio and absolute profit)
                # Higher score = better opportunity
                ratio_parts = result['risk_reward_ratio'].split(':')
                rr_ratio = float(ratio_parts[1]) if len(ratio_parts) == 2 else 0
                
                # Score formula: (R:R ratio * 50) + (potential profit / 100)
                # This balances both ratio quality and absolute profit potential
                score = (rr_ratio * 50) + (result['potential_profit_amount'] / 100)
                result['opportunity_score'] = round(score, 2)
                result['rr_ratio_numeric'] = rr_ratio
                
                results.append(result)
                print(f"✅ R:R={result['risk_reward_ratio']}, Score={score:.2f}")
                
            except Exception as e:
                failed.append({'ticker': ticker, 'error': str(e)})
                print(f"❌ Failed: {str(e)[:50]}")
        
        # Sort by opportunity score (descending)
        results.sort(key=lambda x: x['opportunity_score'], reverse=True)
        
        # Return top N opportunities
        return {
            'analyzed_count': len(results),
            'failed_count': len(failed),
            'top_opportunities': results[:top_n],
            'all_opportunities': results,
            'failed_tickers': failed,
            'criteria': {
                'investment_per_stock': investment_amount,
                'risk_tolerance': risk_tolerance,
                'top_n': top_n
            }
        }
    
    def get_risk_summary(self, result):
        """
        Generate a human-readable summary of the risk-reward analysis.
        
        Args:
            result: Output dictionary from calculate_risk_reward()
        
        Returns:
            str: Formatted summary text
        """
        summary = f"""
╔══════════════════════════════════════════════════════════════╗
║         RISK-REWARD ANALYSIS - {result['ticker']:^20s}        ║
╚══════════════════════════════════════════════════════════════╝

📊 Investment Details:
   Current Price:        ₹{result['current_price']:,.2f}
   Investment Amount:    ₹{result['investment_amount']:,.2f}
   Shares Purchasable:   {result['shares_purchasable']} shares
   Risk Tolerance:       {result['risk_tolerance'].upper()}

🎯 Target Levels:
   Stop Loss Price:      ₹{result['stop_loss_price']:,.2f}
   Target Price:         ₹{result['target_price']:,.2f}

💰 Potential Outcomes:
   Maximum Loss:         ₹{result['potential_loss_amount']:,.2f} 💸
   Projected Profit:     ₹{result['potential_profit_amount']:,.2f} 📈
   Risk-Reward Ratio:    {result['risk_reward_ratio']}

📉 Volatility Metric:
   ATR (14-day):         ₹{result['atr_value']:.2f}

════════════════════════════════════════════════════════════════
"""
        return summary
