# api/routes.py - Minimal routing only
from flask import Blueprint, request, jsonify, current_app
from datetime import datetime
from services.sent_an import OptimizedSentimentAnalyzer
from services.price_pred import OptimizedPricePredictor
from services.signal_fuser import SignalFuser
from services.explainer import Explainer
from utils.helpers import get_bse_client
from watchlist import get_watchlist_db

api_bp = Blueprint('api', __name__)

@api_bp.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'timestamp': datetime.now().isoformat()})

@api_bp.route('/analyze', methods=['POST'])
def analyze_stock():
    """Full stock analysis with reasoning"""
    try:
        data = request.get_json()
        if not data or 'bse_code' not in data:
            return jsonify({'error': 'bse_code required'}), 400
        
        bse_code = data['bse_code']
        config = current_app.config['TRADING_CONFIG']
        
        if bse_code not in config.STOCK_MAPPING:
            return jsonify({'error': f'Stock {bse_code} not supported'}), 404
        
        yahoo_symbol, company_name = config.STOCK_MAPPING[bse_code]
        symbol = yahoo_symbol.replace('.NS', '').replace('.BO', '')
        
        # Initialize services
        sentiment_analyzer = OptimizedSentimentAnalyzer(config)
        price_predictor = OptimizedPricePredictor(config)
        signal_fuser = SignalFuser(config)
        explainer = Explainer()
        bse_client = get_bse_client(config)
        
        # Get analysis
        days = data.get('days', config.SENTIMENT_LOOKBACK_DAYS)
        announcements = bse_client.get_corporate_announcements(bse_code, days=days)
        sentiment_result = sentiment_analyzer.analyze_news_sentiment(announcements)
        price_result = price_predictor.predict_next_day(yahoo_symbol)
        
        if sentiment_result and price_result:
            fused_signal = signal_fuser.fuse_signals(sentiment_result, price_result)
        else:
            fused_signal = signal_fuser._get_neutral_signal()
        
        # Format announcements
        formatted_announcements = []
        for ann in announcements[:20]:
            text = f"{ann.get('headline', '')} {ann.get('full_content', '')}".lower()
            sentiment_class = 'Neutral'
            if any(t in text for t in ['profit', 'dividend', 'bonus', 'contract', 'order', 'won']):
                sentiment_class = 'Positive'
            elif any(t in text for t in ['loss', 'penalty', 'investigation', 'shutdown']):
                sentiment_class = 'Negative'
            
            formatted_announcements.append({
                'date': ann.get('date', ''),
                'headline': ann.get('headline', ''),
                'category': ann.get('category', 'General'),
                'sentiment': sentiment_class,
                'link': ann.get('attachment_url', '')
            })
        
        # Map to frontend format
        prediction = price_result.get('prediction', 'STABLE')
        direction_text = 'Increase' if prediction in ['UP', 'Increase'] else 'Decrease' if prediction in ['DOWN', 'Decrease'] else 'Increase'
        
        confidence = float(price_result.get('confidence', price_result.get('probability', 0.5)))
        if confidence is None or confidence == 0:
            confidence = 0.5
        
        sentiment_signal = sentiment_result.get('signal', 'neutral')
        overall_sentiment = 'Positive' if sentiment_signal == 'bullish' else 'Negative' if sentiment_signal == 'bearish' else 'Neutral'
        
        sentiment_score = float(sentiment_result.get('final_sentiment', 0.0) or 0.0)
        total_news = int(sentiment_result.get('total_news', len(announcements)))
        
        # Calculate sentiment ratios
        if sentiment_score > 0.15:
            positive_ratio, negative_ratio = min(0.8, 0.6 + sentiment_score * 0.2), max(0.05, 0.3 - sentiment_score * 0.15)
        elif sentiment_score < -0.15:
            negative_ratio, positive_ratio = min(0.8, 0.6 + abs(sentiment_score) * 0.2), max(0.05, 0.3 - abs(sentiment_score) * 0.15)
        else:
            positive_ratio, negative_ratio = 0.33, 0.33
        neutral_ratio = 1.0 - positive_ratio - negative_ratio
        
        signal_action = fused_signal.get('action', fused_signal.get('signal', 'HOLD')).upper()
        if signal_action not in ['BUY', 'SELL', 'HOLD']:
            signal_action = 'HOLD'
        
        signal_strength = fused_signal.get('strength', 'WEAK').upper()
        strength_text = 'Strong' if signal_strength == 'STRONG' else 'Moderate' if signal_strength == 'MODERATE' else 'Weak'
        
        # Generate reasoning
        reasoning = explainer.generate_reasoning(price_result, sentiment_result, signal_action, strength_text)
        
        response = {
            'symbol': symbol,
            'bse_code': bse_code,
            'yahoo_symbol': yahoo_symbol,
            'company_name': company_name,
            'direction_prediction': {'prediction': direction_text, 'confidence': confidence},
            'fused_signal': {'signal': signal_action, 'strength': strength_text},
            'sentiment_analysis': {
                'overall_sentiment': overall_sentiment,
                'sentiment_score': sentiment_score,
                'news_analyzed': total_news,
                'positive_ratio': round(positive_ratio, 2),
                'negative_ratio': round(negative_ratio, 2),
                'neutral_ratio': round(neutral_ratio, 2)
            },
            'announcements': formatted_announcements,
            'reasoning': reasoning,
            'analysis_metadata': {
                'analyzed_at': datetime.now().strftime('%Y-%m-%dT%H:%M:%SZ'),
                'model_version': 'v2.1'
            }
        }
        
        return jsonify(response), 200
        
    except Exception as e:
        return jsonify({'error': 'Analysis failed', 'message': str(e)}), 500

@api_bp.route('/sentiment', methods=['POST'])
def sentiment_only():
    """Sentiment analysis only"""
    try:
        data = request.get_json()
        if not data or 'bse_code' not in data:
            return jsonify({'error': 'bse_code required'}), 400
        
        config = current_app.config['TRADING_CONFIG']
        sentiment_analyzer = OptimizedSentimentAnalyzer(config)
        bse_client = get_bse_client(config)
        
        bse_code = data['bse_code']
        days = data.get('days', config.SENTIMENT_LOOKBACK_DAYS)
        
        announcements = bse_client.get_corporate_announcements(bse_code, days=days)
        result = sentiment_analyzer.analyze_news_sentiment(announcements)
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api_bp.route('/price', methods=['POST'])
def price_prediction():
    """Price prediction only"""
    try:
        data = request.get_json()
        if not data or 'symbol' not in data:
            return jsonify({'error': 'symbol required'}), 400
        
        config = current_app.config['TRADING_CONFIG']
        price_predictor = OptimizedPricePredictor(config)
        
        result = price_predictor.predict_next_day(data['symbol'])
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@api_bp.route('/simulate-portfolio', methods=['POST'])
def simulate_portfolio():
    """Multi-stock portfolio simulation with fixed 252-day (1 year) timeframe"""
    try:
        data = request.get_json()
        if not data or 'tickers' not in data:
            return jsonify({'error': 'tickers required'}), 400
        
        from services.portfolio_simulator import PortfolioSimulator
        config = current_app.config['TRADING_CONFIG']
        
        # Fixed timeframe: 252 days (1 year)
        FIXED_LOOKBACK_DAYS = 252
        
        print(f"📊 Portfolio simulation request: {len(data['tickers'])} tickers, ₹{data.get('initial_capital', 100000):,.0f}, {FIXED_LOOKBACK_DAYS} days")
        
        simulator = PortfolioSimulator(config)
        result = simulator.simulate(
            tickers=data['tickers'],
            initial_capital=data.get('initial_capital', 100000),
            lookback_days=FIXED_LOOKBACK_DAYS
        )
        
        print(f"✅ Simulation complete: {result['total_return_percentage']:.2f}% return, {len(result['trade_log'])} trades")
        
        return jsonify(result), 200
    except Exception as e:
        print(f"❌ Portfolio simulation error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@api_bp.route('/backtest', methods=['POST'])
def backtest():
    """Single stock backtest with strategy testing"""
    try:
        data = request.get_json()
        if not data or 'bse_codes' not in data:
            return jsonify({'error': 'bse_codes required (list of BSE codes)'}), 400
        
        from backtest_engine import BacktestEngine
        config = current_app.config['TRADING_CONFIG']
        
        print(f"Backtest request received: {data}")
        
        engine = BacktestEngine(
            config=config,
            initial_capital=data.get('initial_capital', 100000)
        )
        
        result = engine.execute_backtest(
            bse_codes=data['bse_codes'],
            start_date=data.get('start_date', '2024-01-01'),
            end_date=data.get('end_date', '2025-01-01'),
            strategy=data.get('strategy', 'moderate')
        )
        
        print(f"Backtest completed: {result.total_trades} trades, {result.total_return:.2f}% return")
        
        # Convert to JSON-serializable format
        response = {
            'total_return': float(result.total_return),
            'annual_return': float(result.annual_return),
            'sharpe_ratio': float(result.sharpe_ratio),
            'max_drawdown': float(result.max_drawdown),
            'win_rate': float(result.win_rate),
            'total_trades': int(result.total_trades),
            'profitable_trades': int(result.profitable_trades),
            'trades': result.trades[:50],  # Limit to first 50 trades for API response
            'metrics': result.metrics
        }
        
        return jsonify(response), 200
    except Exception as e:
        print(f"Backtest error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500


@api_bp.route('/risk-reward', methods=['POST'])
def calculate_risk_reward():
    """Calculate risk-reward for a stock investment"""
    try:
        data = request.get_json()
        if not data or 'ticker' not in data or 'investment_amount' not in data:
            return jsonify({'error': 'ticker and investment_amount required'}), 400
        
        from services.risk_reward import RiskRewardCalculator
        
        calculator = RiskRewardCalculator()
        result = calculator.calculate_risk_reward(
            ticker=data['ticker'],
            investment_amount=data['investment_amount'],
            risk_tolerance=data.get('risk_tolerance', 'medium')
        )
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@api_bp.route('/risk-reward/best-opportunities', methods=['POST'])
def find_best_opportunities():
    """Find best investment opportunities from watchlist"""
    try:
        data = request.get_json()
        if not data or 'tickers' not in data or 'investment_amount' not in data:
            return jsonify({'error': 'tickers (list) and investment_amount required'}), 400
        
        from services.risk_reward import RiskRewardCalculator
        
        calculator = RiskRewardCalculator()
        result = calculator.find_best_opportunities(
            tickers=data['tickers'],
            investment_amount=data['investment_amount'],
            risk_tolerance=data.get('risk_tolerance', 'medium'),
            top_n=data.get('top_n', 5)
        )
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@api_bp.route('/market-status', methods=['GET'])
def get_market_status():
    """Get current Indian market health analysis"""
    try:
        from services.market_status import MarketStatusAnalyzer
        
        analyzer = MarketStatusAnalyzer()
        health = analyzer.get_market_health()
        
        return jsonify(health), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@api_bp.route('/watchlist/predictions', methods=['POST'])
def get_watchlist_predictions():
    """Get predictions for multiple stocks in watchlist"""
    try:
        data = request.get_json()
        if not data or 'tickers' not in data:
            return jsonify({'error': 'tickers (list) required'}), 400
        
        from services.watchlist_notifier import get_predictions_for_watchlist
        
        predictions = get_predictions_for_watchlist(data['tickers'])
        
        return jsonify({
            'predictions': predictions,
            'timestamp': datetime.now().isoformat()
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    

@api_bp.route('/news-trends', methods=['POST'])
def analyze_news_trends():
    """
    Analyze market trends based on news using Gemini AI
    
    Request Body:
    {
        "query": "optional search query",
        "bse_code": "optional BSE code for stock-specific analysis",
        "sector": "optional sector name",
        "days_back": 7
    }
    """
    try:
        from suggestion import NewsMarketTrendAnalyzer
        
        data = request.get_json() or {}
        
        # Get config
        config = current_app.config['TRADING_CONFIG']
        
        # Initialize analyzer
        analyzer = NewsMarketTrendAnalyzer(config)
        
        # Get parameters
        bse_code = data.get('bse_code')
        sector = data.get('sector')
        query = data.get('query', 'Indian stock market')
        days_back = data.get('days_back', 7)
        
        # Stock-specific analysis
        if bse_code and bse_code in config.STOCK_MAPPING:
            yahoo_symbol, company_name = config.STOCK_MAPPING[bse_code]
            result = analyzer.get_stock_specific_news_impact(
                bse_code=bse_code,
                stock_name=company_name,
                days_back=days_back
            )
            result['stock_info'] = {
                'bse_code': bse_code,
                'name': company_name,
                'yahoo_symbol': yahoo_symbol
            }
        
        # Sector-specific analysis
        elif sector:
            result = analyzer.get_sector_trend_analysis(
                sector=sector,
                days_back=days_back
            )
            result['sector'] = sector
        
        # General market analysis
        else:
            news_articles = analyzer.fetch_financial_news(
                query=query,
                days_back=days_back,
                max_articles=50
            )
            result = analyzer.analyze_market_trends_with_gemini(
                news_articles=news_articles
            )
        
        return jsonify({
            'success': True,
            'data': result
        })
        
    except ValueError as e:
        return jsonify({
            'success': False,
            'error': 'Configuration error',
            'message': str(e),
            'setup_instructions': {
                'gemini_api': 'Get API key from https://makersuite.google.com/app/apikey',
                'news_api': 'Get API key from https://newsapi.org/ (optional)',
                'gnews_api': 'Get API key from https://gnews.io/ (optional)'
            }
        }), 500
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': 'Analysis failed',
            'message': str(e)
        }), 500


@api_bp.route('/news-impact/<bse_code>', methods=['GET'])
def get_news_impact_for_stock(bse_code):
    """
    Quick endpoint to get news impact for a specific stock
    """
    try:
        from suggestion import NewsMarketTrendAnalyzer
        
        config = current_app.config['TRADING_CONFIG']
        
        if bse_code not in config.STOCK_MAPPING:
            return jsonify({'error': f'Stock {bse_code} not supported'}), 404
        
        yahoo_symbol, company_name = config.STOCK_MAPPING[bse_code]
        
        analyzer = NewsMarketTrendAnalyzer(config)
        result = analyzer.get_stock_specific_news_impact(
            bse_code=bse_code,
            stock_name=company_name,
            days_back=7
        )
        
        return jsonify({
            'success': True,
            'bse_code': bse_code,
            'company_name': company_name,
            'data': result
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
    
@api_bp.route('/watchlist', methods=['GET'])
def get_watchlist():
    """Get all stocks in watchlist"""
    db = get_watchlist_db()
    stocks = db.get_all_stocks()
    return jsonify({'success': True, 'stocks': stocks, 'count': len(stocks)})


@api_bp.route('/watchlist', methods=['POST'])
def add_to_watchlist():
    """Add stock to watchlist - Body: {"symbol": "TCS.NS"}"""
    data = request.get_json()
    if not data or 'symbol' not in data:
        return jsonify({'success': False, 'error': 'symbol required'}), 400
    
    db = get_watchlist_db()
    result = db.add_stock(data['symbol'])
    status = 201 if result['success'] else 409
    return jsonify(result), status


@api_bp.route('/watchlist/<symbol>', methods=['DELETE'])
def remove_from_watchlist(symbol):
    """Remove stock from watchlist"""
    db = get_watchlist_db()
    result = db.remove_stock(symbol)
    status = 200 if result['success'] else 404
    return jsonify(result), status


@api_bp.route('/watchlist/clear', methods=['DELETE'])
def clear_watchlist():
    """Clear entire watchlist"""
    db = get_watchlist_db()
    result = db.clear_watchlist()
    return jsonify(result)


@api_bp.route('/markets/live', methods=['GET'])
def get_live_market_data():
    """
    Get live market data for all supported stocks
    Returns real-time prices, changes, and volumes
    """
    import yfinance as yf
    from concurrent.futures import ThreadPoolExecutor, as_completed
    
    try:
        config = current_app.config['TRADING_CONFIG']
        stock_mapping = config.STOCK_MAPPING
        
        def fetch_stock_data(bse_code, yahoo_symbol, company_name):
            """Fetch real-time data for a single stock"""
            try:
                ticker = yf.Ticker(yahoo_symbol)
                info = ticker.info
                history = ticker.history(period='5d')
                
                if history.empty:
                    return None
                
                # Get latest price data
                latest = history.iloc[-1]
                previous = history.iloc[-2] if len(history) > 1 else latest
                
                current_price = latest['Close']
                previous_close = previous['Close']
                change = current_price - previous_close
                change_percent = (change / previous_close) * 100
                
                # Extract symbol without .NS/.BO suffix
                symbol = yahoo_symbol.replace('.NS', '').replace('.BO', '')
                
                return {
                    'symbol': symbol,
                    'bse_code': bse_code,
                    'yahoo_symbol': yahoo_symbol,
                    'name': company_name,
                    'price': round(current_price, 2),
                    'change': round(change, 2),
                    'change_percent': round(change_percent, 2),
                    'volume': int(latest['Volume']),
                    'high': round(latest['High'], 2),
                    'low': round(latest['Low'], 2),
                    'open': round(latest['Open'], 2),
                    'previous_close': round(previous_close, 2),
                    'market_cap': info.get('marketCap', 0),
                    'sector': info.get('sector', 'Unknown'),
                    'industry': info.get('industry', 'Unknown'),
                }
            except Exception as e:
                logging.error(f"Error fetching data for {yahoo_symbol}: {str(e)}")
                return None
        
        # Fetch data concurrently for all stocks
        stocks_data = []
        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = {
                executor.submit(fetch_stock_data, bse_code, yahoo_symbol, company_name): bse_code
                for bse_code, (yahoo_symbol, company_name) in stock_mapping.items()
            }
            
            for future in as_completed(futures):
                result = future.result()
                if result:
                    stocks_data.append(result)
        
        # Sort by symbol
        stocks_data.sort(key=lambda x: x['symbol'])
        
        return jsonify({
            'success': True,
            'timestamp': datetime.now().isoformat(),
            'total_stocks': len(stocks_data),
            'stocks': stocks_data
        })
        
    except Exception as e:
        logging.error(f"Market data fetch error: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@api_bp.route('/markets/quote/<symbol>', methods=['GET'])
def get_stock_quote(symbol):
    """
    Get detailed quote for a specific stock
    Symbol can be either BSE code or Yahoo symbol
    """
    import yfinance as yf
    
    try:
        config = current_app.config['TRADING_CONFIG']
        
        # Check if symbol is BSE code
        if symbol in config.STOCK_MAPPING:
            yahoo_symbol, company_name = config.STOCK_MAPPING[symbol]
            bse_code = symbol
        else:
            # Try to find by Yahoo symbol
            yahoo_symbol = symbol if '.NS' in symbol or '.BO' in symbol else f"{symbol}.NS"
            # Find BSE code
            bse_code = next((k for k, v in config.STOCK_MAPPING.items() if v[0] == yahoo_symbol), None)
            company_name = next((v[1] for k, v in config.STOCK_MAPPING.items() if v[0] == yahoo_symbol), symbol)
        
        ticker = yf.Ticker(yahoo_symbol)
        info = ticker.info
        history = ticker.history(period='1mo')
        
        if history.empty:
            return jsonify({'success': False, 'error': 'No data available'}), 404
        
        latest = history.iloc[-1]
        previous = history.iloc[-2] if len(history) > 1 else latest
        
        current_price = latest['Close']
        previous_close = previous['Close']
        change = current_price - previous_close
        change_percent = (change / previous_close) * 100
        
        # Calculate 52-week high/low
        high_52w = history['High'].max()
        low_52w = history['Low'].min()
        
        quote_data = {
            'symbol': yahoo_symbol.replace('.NS', '').replace('.BO', ''),
            'bse_code': bse_code,
            'yahoo_symbol': yahoo_symbol,
            'name': company_name,
            'price': round(current_price, 2),
            'change': round(change, 2),
            'change_percent': round(change_percent, 2),
            'volume': int(latest['Volume']),
            'avg_volume': int(history['Volume'].mean()),
            'high': round(latest['High'], 2),
            'low': round(latest['Low'], 2),
            'open': round(latest['Open'], 2),
            'previous_close': round(previous_close, 2),
            'high_52w': round(high_52w, 2),
            'low_52w': round(low_52w, 2),
            'market_cap': info.get('marketCap', 0),
            'pe_ratio': info.get('trailingPE', 0),
            'eps': info.get('trailingEps', 0),
            'dividend_yield': info.get('dividendYield', 0),
            'sector': info.get('sector', 'Unknown'),
            'industry': info.get('industry', 'Unknown'),
        }
        
        return jsonify({
            'success': True,
            'data': quote_data,
            'timestamp': datetime.now().isoformat()
        })
        
    except Exception as e:
        logging.error(f"Quote fetch error for {symbol}: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@api_bp.route('/markets/history/<symbol>', methods=['GET'])
def get_stock_history(symbol):
    """
    Get historical price data for candlestick charts
    Query params:
    - period: 1d, 5d, 1mo, 3mo, 6mo, 1y, 2y, 5y, 10y, ytd, max (default: 1mo)
    - interval: 1m, 2m, 5m, 15m, 30m, 60m, 90m, 1h, 1d, 5d, 1wk, 1mo, 3mo (default: 1d)
    """
    import yfinance as yf
    
    try:
        config = current_app.config['TRADING_CONFIG']
        
        # Get query parameters
        period = request.args.get('period', '1mo')
        interval = request.args.get('interval', '1d')
        
        # Check if symbol is BSE code
        if symbol in config.STOCK_MAPPING:
            yahoo_symbol, company_name = config.STOCK_MAPPING[symbol]
            bse_code = symbol
        else:
            # Try to find by Yahoo symbol
            yahoo_symbol = symbol if '.NS' in symbol or '.BO' in symbol else f"{symbol}.NS"
            bse_code = next((k for k, v in config.STOCK_MAPPING.items() if v[0] == yahoo_symbol), None)
            company_name = next((v[1] for k, v in config.STOCK_MAPPING.items() if v[0] == yahoo_symbol), symbol)
        
        ticker = yf.Ticker(yahoo_symbol)
        history = ticker.history(period=period, interval=interval)
        
        if history.empty:
            return jsonify({'success': False, 'error': 'No historical data available'}), 404
        
        # Convert to candlestick format
        candles = []
        for timestamp, row in history.iterrows():
            candles.append({
                'time': timestamp.isoformat(),
                'timestamp': int(timestamp.timestamp() * 1000),
                'open': round(float(row['Open']), 2),
                'high': round(float(row['High']), 2),
                'low': round(float(row['Low']), 2),
                'close': round(float(row['Close']), 2),
                'volume': int(row['Volume'])
            })
        
        return jsonify({
            'success': True,
            'symbol': yahoo_symbol.replace('.NS', '').replace('.BO', ''),
            'bse_code': bse_code,
            'yahoo_symbol': yahoo_symbol,
            'name': company_name,
            'period': period,
            'interval': interval,
            'candles': candles,
            'total_candles': len(candles)
        })
        
    except Exception as e:
        logging.error(f"History fetch error for {symbol}: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500