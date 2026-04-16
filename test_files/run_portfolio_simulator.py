# run_portfolio_simulator.py - Rapid Portfolio Backtest Runner
from config.settings import Config
from backtest_engine import BacktestEngine
import json

def run_portfolio_simulation():
    """Run multi-stock portfolio simulation"""
    print("🚀 RAPID PORTFOLIO BACKTEST SIMULATOR")
    print("=" * 60)
    
    # Initialize
    config = Config()
    engine = BacktestEngine(config)
    
    # Configuration
    tickers = ['532540','500209','500325']  # TCS only (single stock test)
    initial_capital = 100000  # ₹1 Lakh
    lookback_days = 60  # Last 60 days (increased for better testing)
    
    print(f"📊 Configuration:")
    print(f"   Tickers: {tickers}")
    print(f"   Initial Capital: ₹{initial_capital:,.2f}")
    print(f"   Lookback Period: {lookback_days} days")
    print(f"   Max Allocation: 20% per stock")
    print(f"   Stop Loss: -3% (tighter)")
    print(f"   Take Profit: +15% (wider)")
    print(f"   Signal Filter: BUY/STRONG_BUY + Confidence >50%")
    print(f"   Analysis Mode: Technical Only (No News/Sentiment)")
    print("\n" + "=" * 60 + "\n")
    
    try:
        # Run simulation
        result = engine.simulate_portfolio(
            tickers=tickers,
            initial_capital=initial_capital,
            lookback_days=lookback_days
        )
        
        # Detailed Results
        print("\n" + "=" * 60)
        print("📊 DETAILED RESULTS")
        print("=" * 60)
        
        # Performance Metrics
        print("\n💰 Performance Metrics:")
        print(f"   Initial Capital:      ₹{result['initial_capital']:,.2f}")
        print(f"   Final Portfolio:      ₹{result['final_portfolio_value']:,.2f}")
        print(f"   Total Return:         {result['total_return_percentage']:.2f}%")
        print(f"   Final Cash Balance:   ₹{result['final_cash']:,.2f}")
        print(f"   Holdings Value:       ₹{result['final_holdings_value']:,.2f}")
        
        # Trade Statistics
        print("\n📈 Trade Statistics:")
        print(f"   Total Trades:         {result['total_trades']}")
        print(f"   Buy Orders:           {result['buy_trades']}")
        print(f"   Sell Orders:          {result['sell_trades']}")
        print(f"   Active Positions:     {len(result['active_holdings'])}")
        
        # Active Holdings
        if result['active_holdings']:
            print("\n📦 Current Holdings:")
            for ticker, holding in result['active_holdings'].items():
                ticker_name = config.STOCK_MAPPING.get(ticker, [ticker])[0]
                print(f"   {ticker_name:20s} | Qty: {holding['quantity']:4d} | "
                      f"Entry: ₹{holding['entry_price']:8.2f} | Date: {holding['entry_date']}")
        
        # Recent Trades
        if result['trade_log']:
            print(f"\n📋 Trade Log (Last 10 trades):")
            for trade in result['trade_log'][-10:]:
                action_emoji = "💰" if trade['action'] == 'BUY' else "💸"
                ticker_name = config.STOCK_MAPPING.get(trade['ticker'], [trade['ticker']])[0]
                
                print(f"   {action_emoji} {trade['date']} | {action_emoji} {trade['action']:4s} | "
                      f"{ticker_name:15s} | Qty: {trade['quantity']:4d} | Price: ₹{trade['price']:8.2f}")
                
                if trade['action'] == 'SELL' and 'pnl_percent' in trade:
                    pnl_emoji = "📈" if trade['pnl_percent'] > 0 else "📉"
                    print(f"      {pnl_emoji} P&L: {trade['pnl_percent']:+.2f}% | Reason: {trade.get('reason', 'N/A')}")
        
        # Daily Balance Trend
        if result['daily_balance_history']:
            print(f"\n📊 Portfolio Value Trend (First & Last 5 days):")
            history = result['daily_balance_history']
            
            print("\n   First 5 days:")
            for day in history[:5]:
                print(f"   {day['date']} | Value: ₹{day['value']:10,.2f} | "
                      f"Cash: ₹{day['cash']:10,.2f} | Holdings: {day['holdings_count']}")
            
            if len(history) > 10:
                print("\n   Last 5 days:")
                for day in history[-5:]:
                    print(f"   {day['date']} | Value: ₹{day['value']:10,.2f} | "
                          f"Cash: ₹{day['cash']:10,.2f} | Holdings: {day['holdings_count']}")
        
        # Export to JSON
        output_file = 'portfolio_simulation_result.json'
        with open(output_file, 'w') as f:
            json.dump(result, f, indent=2)
        print(f"\n💾 Full results saved to: {output_file}")
        
        # Summary
        print("\n" + "=" * 60)
        print("✅ SIMULATION COMPLETE!")
        print("=" * 60)
        
        return result
        
    except Exception as e:
        print(f"\n❌ Simulation failed: {e}")
        import traceback
        print(f"\nError details:\n{traceback.format_exc()}")
        return None

if __name__ == "__main__":
    result = run_portfolio_simulation()
    
    if result:
        print(f"\n🎯 Quick Summary:")
        print(f"   Return: {result['total_return_percentage']:.2f}%")
        print(f"   Profit/Loss: ₹{result['final_portfolio_value'] - result['initial_capital']:,.2f}")