# test_market_status.py - Test Market Status Analyzer
import sys
from pathlib import Path

# Add workspace root to Python path
workspace_root = Path(__file__).parent
sys.path.insert(0, str(workspace_root))

from services.market_status import MarketStatusAnalyzer
import json


def test_market_status():
    """Test the Market Status Analyzer"""
    
    print("=" * 80)
    print(" 🌤️  INDIAN MARKET HEALTH ANALYZER - LIVE TEST")
    print("=" * 80)
    
    try:
        # Initialize analyzer
        analyzer = MarketStatusAnalyzer()
        
        # Get market health
        health = analyzer.get_market_health()
        
        # Check if there was an error
        if 'error' in health:
            print(f"\n❌ Error: {health['error']}")
            print(f"   {health.get('message', '')}")
            return None
        
        # Display JSON output
        print("\n" + "=" * 80)
        print(" 📊 MARKET HEALTH DATA (JSON)")
        print("=" * 80)
        print(json.dumps(health, indent=2))
        
        # Display human-readable summary
        print("\n" + "=" * 80)
        print(" 📈 MARKET SUMMARY")
        print("=" * 80)
        summary = analyzer.get_market_summary_text(health)
        print(summary)
        
        # Quick interpretation guide
        print("\n" + "=" * 80)
        print(" 📚 QUICK REFERENCE GUIDE")
        print("=" * 80)
        print("""
🌤️  WEATHER CONDITIONS:

   ☀️  SUNNY (Safe/Optimistic)
       → Nifty is UP (> 0%) AND VIX is LOW (< 15)
       → Great time to look for investment opportunities
       → Low risk, favorable conditions
   
   ☁️  CLOUDY (Uncertain/Choppy)
       → Nifty is FLAT (-0.3% to +0.3%) OR VIX is MODERATE (15-20)
       → Market is undecided, wait for clearer signals
       → Medium risk, proceed with caution
   
   ⛈️  STORMY (High Risk/Panic)
       → Nifty is DOWN (< -0.5%) OR VIX is HIGH (> 20)
       → High volatility and risk
       → Avoid risky trades, stay safe

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 MARKET STATUS:

   🐂 BULLISH    → Nifty up > 0.5%
   🐻 BEARISH    → Nifty down < -0.5%
   ➡️  NEUTRAL   → Nifty between -0.5% and +0.5%

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

😨 VIX INTERPRETATION:

   VIX < 15      → LOW volatility (calm market)
   VIX 15-20     → MODERATE volatility (normal)
   VIX > 20      → HIGH volatility (fearful market)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚖️  MARKET BREADTH:

   Strong Positive  → 70%+ stocks are green (buyers winning)
   Positive         → 50-70% stocks are green
   Negative         → 30-50% stocks are green
   Strong Negative  → < 30% stocks are green (sellers winning)

        """)
        
        print("=" * 80)
        print(" ✅ TEST COMPLETED SUCCESSFULLY")
        print("=" * 80)
        
        return health
        
    except Exception as e:
        print(f"\n❌ Test failed: {e}")
        import traceback
        print(f"\nError details:\n{traceback.format_exc()}")
        return None


def test_weather_logic():
    """Test the weather determination logic with sample data"""
    
    print("\n\n" + "=" * 80)
    print(" 🧪 TESTING WEATHER LOGIC")
    print("=" * 80)
    
    analyzer = MarketStatusAnalyzer()
    
    # Test scenarios
    scenarios = [
        {'nifty': 1.5, 'vix': 12, 'expected': 'Sunny'},
        {'nifty': 0.1, 'vix': 18, 'expected': 'Cloudy'},
        {'nifty': -1.0, 'vix': 14, 'expected': 'Stormy'},
        {'nifty': 0.5, 'vix': 22, 'expected': 'Stormy'},
        {'nifty': -0.2, 'vix': 16, 'expected': 'Cloudy'},
    ]
    
    print("\n" + "-" * 80)
    print(f"{'Scenario':<12} {'Nifty %':>10} {'VIX':>8} {'Expected':>12} {'Result':>12} {'Status':>10}")
    print("-" * 80)
    
    for i, scenario in enumerate(scenarios, 1):
        weather = analyzer.determine_market_weather(scenario['nifty'], scenario['vix'])
        status = "✅ PASS" if weather['condition'] == scenario['expected'] else "❌ FAIL"
        
        print(f"Test {i:<7} {scenario['nifty']:>9.1f}% {scenario['vix']:>8.1f} "
              f"{scenario['expected']:>12} {weather['condition']:>12} {status:>10}")
    
    print("-" * 80)


def demo_api_usage():
    """Demonstrate how to use this in your API/backend"""
    
    print("\n\n" + "=" * 80)
    print(" 🔌 API INTEGRATION EXAMPLE")
    print("=" * 80)
    
    print("""
# Example: Flask API endpoint

from flask import Flask, jsonify
from services.market_status import MarketStatusAnalyzer

app = Flask(__name__)

@app.route('/api/market/health', methods=['GET'])
def get_market_health():
    '''Get current market health status'''
    try:
        analyzer = MarketStatusAnalyzer()
        health = analyzer.get_market_health()
        return jsonify(health), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Frontend can then display:
# - Weather emoji based on health['market_weather']['emoji']
# - Market status badge based on health['market_status']
# - Sector cards showing top/lagging sectors
# - Breadth indicator showing market sentiment
    """)
    
    print("=" * 80)


if __name__ == "__main__":
    # Run main test
    result = test_market_status()
    
    # Run weather logic test
    test_weather_logic()
    
    # Show API integration example
    demo_api_usage()
    
    print("\n\n" + "=" * 80)
    print(" 🎓 USAGE TIPS")
    print("=" * 80)
    print("""
REFRESH FREQUENCY:
   - Run this every 5-15 minutes during market hours (9:15 AM - 3:30 PM IST)
   - Cache results to avoid excessive API calls
   - yfinance has rate limits, so don't call too frequently

BEGINNER-FRIENDLY DISPLAY:
   - Show the weather emoji prominently (☀️/☁️/⛈️)
   - Use color coding: Green (Sunny), Yellow (Cloudy), Red (Stormy)
   - Display the beginner tip to guide new traders
   - Use simple language from the 'summary' field

INTEGRATION IDEAS:
   1. Homepage Dashboard: Show market weather as a banner
   2. Trade Confirmation: Warn users if weather is Stormy
   3. Push Notifications: Alert when weather changes from Sunny to Stormy
   4. Portfolio Page: Show how current weather affects holdings

ERROR HANDLING:
   - The function returns 'Unknown' if data fetch fails
   - Always check for 'error' key in response
   - Have a fallback UI when data is unavailable
    """)
    print("=" * 80)
