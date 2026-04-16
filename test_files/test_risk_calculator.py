# test_risk_calculator.py - Standalone Test for Risk-Reward Calculator
import sys
from pathlib import Path

# Add workspace root to Python path
workspace_root = Path(__file__).parent
sys.path.insert(0, str(workspace_root))

from services.risk_reward import RiskRewardCalculator
import json


def test_best_opportunities():
    """Find the best 5 investment opportunities from a watchlist"""
    
    print("=" * 80)
    print(" 🎯 FINDING BEST INVESTMENT OPPORTUNITIES")
    print("=" * 80)
    
    # Configuration - Your stock watchlist
    watchlist = [
        'RELIANCE.NS',   # Reliance Industries
        'TCS.NS',        # Tata Consultancy Services
        'INFY.NS',       # Infosys
        'HDFCBANK.NS',   # HDFC Bank
        'ICICIBANK.NS',  # ICICI Bank
        'HINDUNILVR.NS', # Hindustan Unilever
        'BAJFINANCE.NS', # Bajaj Finance
        'SBIN.NS',       # State Bank of India
        'BHARTIARTL.NS', # Bharti Airtel
        'ITC.NS',        # ITC Limited
        'KOTAKBANK.NS',  # Kotak Mahindra Bank
        'LT.NS',         # Larsen & Toubro
        'AXISBANK.NS',   # Axis Bank
        'ASIANPAINT.NS', # Asian Paints
        'MARUTI.NS'      # Maruti Suzuki
    ]
    
    investment_per_stock = 50000  # ₹50,000 per stock
    risk_tolerance = 'medium'     # Options: 'low', 'medium', 'high'
    top_n = 5                     # Number of top picks to show
    
    print(f"\n📋 Analysis Configuration:")
    print(f"   Watchlist Size:         {len(watchlist)} stocks")
    print(f"   Investment per Stock:   ₹{investment_per_stock:,}")
    print(f"   Risk Tolerance:         {risk_tolerance.upper()}")
    print(f"   Top Picks to Show:      {top_n}")
    print("\n" + "=" * 80)
    
    try:
        # Initialize calculator
        calculator = RiskRewardCalculator()
        
        # Find best opportunities
        analysis = calculator.find_best_opportunities(
            tickers=watchlist,
            investment_amount=investment_per_stock,
            risk_tolerance=risk_tolerance,
            top_n=top_n
        )
        
        # Display results summary
        print("\n" + "=" * 80)
        print(" 📊 ANALYSIS SUMMARY")
        print("=" * 80)
        print(f"\n   Stocks Analyzed:     {analysis['analyzed_count']}/{len(watchlist)}")
        print(f"   Stocks Failed:       {analysis['failed_count']}")
        
        if analysis['failed_tickers']:
            print(f"\n   ⚠️  Failed Tickers:")
            for fail in analysis['failed_tickers']:
                print(f"      • {fail['ticker']}: {fail['error'][:60]}")
        
        # Display TOP 5 opportunities
        print("\n" + "=" * 80)
        print(f" 🏆 TOP {top_n} INVESTMENT OPPORTUNITIES")
        print("=" * 80)
        print(f"\n{'Rank':<6} {'Ticker':<18} {'Price':>10} {'R:R Ratio':>12} {'Profit':>15} {'Loss':>15} {'Score':>10}")
        print("-" * 95)
        
        for rank, opp in enumerate(analysis['top_opportunities'], 1):
            emoji = "🥇" if rank == 1 else "🥈" if rank == 2 else "🥉" if rank == 3 else "📊"
            print(f"{emoji} #{rank:<3} {opp['ticker']:<18} "
                  f"₹{opp['current_price']:>8,.2f} "
                  f"{opp['risk_reward_ratio']:>12} "
                  f"₹{opp['potential_profit_amount']:>13,.2f} "
                  f"₹{opp['potential_loss_amount']:>13,.2f} "
                  f"{opp['opportunity_score']:>10.2f}")
        
        # Detailed breakdown of top 3
        print("\n" + "=" * 80)
        print(" 📈 DETAILED BREAKDOWN - TOP 3 PICKS")
        print("=" * 80)
        
        for rank, opp in enumerate(analysis['top_opportunities'][:3], 1):
            print(f"\n{'─' * 80}")
            print(f"#{rank}. {opp['ticker']} - Opportunity Score: {opp['opportunity_score']:.2f}")
            print(f"{'─' * 80}")
            print(f"   Current Price:         ₹{opp['current_price']:,.2f}")
            print(f"   Shares Purchasable:    {opp['shares_purchasable']} shares")
            print(f"   Investment Required:   ₹{opp['shares_purchasable'] * opp['current_price']:,.2f}")
            print(f"\n   Target Levels:")
            print(f"      Stop Loss:          ₹{opp['stop_loss_price']:,.2f} ({((opp['stop_loss_price']/opp['current_price']-1)*100):+.2f}%)")
            print(f"      Target Price:       ₹{opp['target_price']:,.2f} ({((opp['target_price']/opp['current_price']-1)*100):+.2f}%)")
            print(f"\n   Potential Outcomes:")
            print(f"      Max Loss:           ₹{opp['potential_loss_amount']:,.2f} 💸")
            print(f"      Projected Profit:   ₹{opp['potential_profit_amount']:,.2f} 📈")
            print(f"      Risk-Reward Ratio:  {opp['risk_reward_ratio']}")
            print(f"\n   Volatility:            ATR = ₹{opp['atr_value']:.2f} (14-day)")
            
            # Quality assessment
            if opp['rr_ratio_numeric'] >= 2.0:
                quality = "✅ EXCELLENT - Strong risk-reward profile"
            elif opp['rr_ratio_numeric'] >= 1.5:
                quality = "⚠️  GOOD - Acceptable risk-reward"
            else:
                quality = "⚠️  MODERATE - Lower risk-reward ratio"
            print(f"\n   Assessment:            {quality}")
        
        # Investment recommendation
        print("\n" + "=" * 80)
        print(" 💡 INVESTMENT RECOMMENDATION")
        print("=" * 80)
        
        total_investment = sum(opp['shares_purchasable'] * opp['current_price'] 
                              for opp in analysis['top_opportunities'])
        total_potential_profit = sum(opp['potential_profit_amount'] 
                                    for opp in analysis['top_opportunities'])
        total_max_loss = sum(opp['potential_loss_amount'] 
                            for opp in analysis['top_opportunities'])
        
        print(f"\n   If you invest in all TOP {top_n} stocks:")
        print(f"\n      Total Capital Required:  ₹{total_investment:,.2f}")
        print(f"      Total Potential Profit:  ₹{total_potential_profit:,.2f} 📈")
        print(f"      Total Maximum Loss:      ₹{total_max_loss:,.2f} 💸")
        print(f"      Portfolio R:R Ratio:     1:{(total_potential_profit/total_max_loss):.1f}")
        
        print("\n" + "=" * 80)
        print(" ✅ ANALYSIS COMPLETED SUCCESSFULLY")
        print("=" * 80)
        
        return analysis
        
    except Exception as e:
        print(f"\n❌ Analysis failed: {e}")
        import traceback
        print(f"\nError details:\n{traceback.format_exc()}")
        return None


def test_single_stock():
    """Test single stock analysis (original functionality)"""
    
    print("=" * 70)
    print(" 🎯 SINGLE STOCK RISK-REWARD TEST")
    print("=" * 70)
    
    # Configuration
    test_ticker = "RELIANCE.NS"
    test_amount = 50000
    test_risk_tolerance = "medium"
    
    print(f"\n📋 Test Configuration:")
    print(f"   Ticker:          {test_ticker}")
    print(f"   Investment:      ₹{test_amount:,}")
    print(f"   Risk Tolerance:  {test_risk_tolerance}")
    print("\n" + "-" * 70)
    
    try:
        calculator = RiskRewardCalculator()
        print("\n⏳ Fetching market data and calculating risk-reward...\n")
        
        result = calculator.calculate_risk_reward(
            ticker=test_ticker,
            investment_amount=test_amount,
            risk_tolerance=test_risk_tolerance
        )
        
        print("\n" + "=" * 70)
        print(" 📊 CALCULATION RESULTS (JSON)")
        print("=" * 70)
        print(json.dumps(result, indent=2))
        
        print("\n" + "=" * 70)
        print(" 📈 DETAILED SUMMARY")
        print("=" * 70)
        summary = calculator.get_risk_summary(result)
        print(summary)
        
        print("\n" + "=" * 70)
        print(" 💡 INTERPRETATION")
        print("=" * 70)
        
        ratio_parts = result['risk_reward_ratio'].split(':')
        if len(ratio_parts) == 2:
            ratio_value = float(ratio_parts[1])
            
            if ratio_value >= 2.0:
                advice = "✅ GOOD - This trade offers favorable risk-reward (2:1 or better)"
            elif ratio_value >= 1.5:
                advice = "⚠️  MODERATE - Acceptable risk-reward, but consider your strategy"
            else:
                advice = "❌ POOR - Risk-reward below 1.5:1, consider other opportunities"
            
            print(f"\n   {advice}")
            print(f"\n   For every ₹1 you risk, you could potentially gain ₹{ratio_value:.1f}")
        
        print("\n" + "=" * 70)
        print(" ✅ TEST COMPLETED SUCCESSFULLY")
        print("=" * 70)
        
        return result
        
    except ValueError as ve:
        print(f"\n❌ Validation Error: {ve}")
        print("\n💡 Tips:")
        print("   - Ensure ticker format is correct (e.g., 'RELIANCE.NS' for NSE)")
        print("   - Check if the stock ticker exists")
        print("   - Verify internet connection for data fetching")
        return None
        
    except Exception as e:
        print(f"\n❌ Unexpected Error: {e}")
        import traceback
        print(f"\nError details:\n{traceback.format_exc()}")
        return None


def test_multiple_risk_levels():
    """Test the same stock with different risk tolerance levels"""
    
    print("\n\n" + "=" * 70)
    print(" 🔬 MULTI-LEVEL RISK ANALYSIS")
    print("=" * 70)
    
    ticker = "TCS.NS"  # TCS (NSE)
    amount = 100000  # ₹1 Lakh
    
    print(f"\n📋 Comparing risk levels for {ticker} with ₹{amount:,} investment\n")
    
    calculator = RiskRewardCalculator()
    
    results = {}
    for risk_level in ['low', 'medium', 'high']:
        try:
            print(f"⏳ Calculating for {risk_level.upper()} risk...")
            result = calculator.calculate_risk_reward(ticker, amount, risk_level)
            results[risk_level] = result
            
            print(f"   Stop Loss: ₹{result['stop_loss_price']:.2f} | "
                  f"Target: ₹{result['target_price']:.2f} | "
                  f"R:R = {result['risk_reward_ratio']}")
            
        except Exception as e:
            print(f"   ❌ Failed: {e}")
    
    if results:
        print("\n" + "=" * 70)
        print(" 📊 COMPARISON TABLE")
        print("=" * 70)
        print(f"\n{'Risk Level':<15} {'Stop Loss':>12} {'Target':>12} {'Max Loss':>15} {'Max Profit':>15} {'R:R Ratio':>12}")
        print("-" * 90)
        
        for level in ['low', 'medium', 'high']:
            if level in results:
                r = results[level]
                print(f"{level.upper():<15} "
                      f"₹{r['stop_loss_price']:>10.2f} "
                      f"₹{r['target_price']:>10.2f} "
                      f"₹{r['potential_loss_amount']:>13.2f} "
                      f"₹{r['potential_profit_amount']:>13.2f} "
                      f"{r['risk_reward_ratio']:>12}")


if __name__ == "__main__":
    # Run best opportunities finder (main feature)
    result = test_best_opportunities()
    
    # Uncomment below to test single stock analysis
    # test_single_stock()
    
    # Uncomment below to run multi-level comparison
    # test_multiple_risk_levels()
    
    print("\n\n" + "=" * 80)
    print(" 🎓 HOW TO CUSTOMIZE")
    print("=" * 80)
    print("""
TO MODIFY THE WATCHLIST:
Edit the 'watchlist' array in test_best_opportunities() function:
   watchlist = [
       'RELIANCE.NS',
       'TCS.NS',
       'YOUR_STOCK.NS',
       ...
   ]

TO CHANGE INVESTMENT PARAMETERS:
Modify these variables in test_best_opportunities():
   - investment_per_stock = 50000    # Investment per stock
   - risk_tolerance = 'medium'       # 'low', 'medium', or 'high'
   - top_n = 5                       # Number of top picks to show

COMMON INDIAN STOCK TICKERS (NSE):
   • RELIANCE.NS    (Reliance Industries)
   • TCS.NS         (Tata Consultancy Services)
   • INFY.NS        (Infosys)
   • HDFCBANK.NS    (HDFC Bank)
   • ICICIBANK.NS   (ICICI Bank)
   • HINDUNILVR.NS  (Hindustan Unilever)
   • BAJFINANCE.NS  (Bajaj Finance)
   • SBIN.NS        (State Bank of India)
   • ITC.NS         (ITC Limited)
   • KOTAKBANK.NS   (Kotak Mahindra Bank)

For BSE tickers, use .BO suffix (e.g., RELIANCE.BO)
    """)
    print("=" * 80)
