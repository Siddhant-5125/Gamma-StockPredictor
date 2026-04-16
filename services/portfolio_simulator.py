"""
Portfolio Simulator Service - Simple, working multi-stock portfolio simulation
Uses ONLY price prediction (no sentiment analysis for speed)
"""
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import List, Dict
import warnings
warnings.filterwarnings('ignore')

class PortfolioSimulator:
    def __init__(self, config):
        self.config = config
        
        # Only use price predictor (no sentiment for speed)
        from services.price_pred import OptimizedPricePredictor
        self.price_predictor = OptimizedPricePredictor(config, verbose=False)
        
        self.trained_models = {}  # Store trained models per stock
        self.historical_data = {}  # Store price data per stock
    
    def simulate(self, tickers: List[str], initial_capital: float = 100000, lookback_days: int = 60) -> Dict:
        """
        Simulate trading multiple stocks over specified period
        
        Args:
            tickers: List of BSE codes or Yahoo symbols
            initial_capital: Starting capital
            lookback_days: Number of trading days to simulate (default: 252 = ~1 year)
            
        Returns:
            Dictionary with portfolio results, trades, and daily history
        """
        print(f"\n{'='*60}")
        print(f"🚀 PORTFOLIO SIMULATOR - FROM SCRATCH")
        print(f"{'='*60}")
        print(f"💰 Capital: ₹{initial_capital:,.2f}")
        print(f"📅 Period: {lookback_days} days")
        print(f"📊 Stocks: {len(tickers)}")
        
        # Convert BSE codes to Yahoo symbols
        yahoo_symbols = []
        for ticker in tickers:
            if ticker.isdigit() and ticker in self.config.STOCK_MAPPING:
                symbol, name = self.config.STOCK_MAPPING[ticker]
                yahoo_symbols.append(symbol)
                print(f"   ✓ {ticker} → {symbol} ({name})")
            elif not ticker.isdigit():
                yahoo_symbols.append(ticker)
                print(f"   ✓ {ticker}")
            else:
                print(f"   ✗ {ticker} - Not found in mapping")
        
        if not yahoo_symbols:
            print("❌ No valid stocks to simulate")
            return self._empty_result(initial_capital)
        
        # Calculate date range
        end_date = datetime.now()
        start_date = end_date - timedelta(days=lookback_days + 90)  # Extra buffer for indicators
        
        print(f"\n{'='*60}")
        print(f"📥 LOADING DATA & TRAINING MODELS")
        print(f"{'='*60}")
        
        # Load data and train models for each stock
        trained_stocks = []
        for symbol in yahoo_symbols:
            print(f"\n🔄 {symbol}...", end=" ")
            
            # Download historical data
            try:
                df = yf.download(symbol, start=start_date, end=end_date, progress=False)
                
                if df.empty:
                    print("❌ No data")
                    continue
                
                # Handle MultiIndex columns
                if isinstance(df.columns, pd.MultiIndex):
                    if symbol in df.columns.get_level_values(1):
                        df = df.xs(symbol, axis=1, level=1)
                    else:
                        df = df.xs(df.columns.get_level_values(1)[0], axis=1, level=1)
                
                # Store raw price data
                self.historical_data[symbol] = df[['Open', 'High', 'Low', 'Close', 'Volume']].copy()
                print(f"✓ Loaded {len(df)} days", end=" | ")
                
                # Train model for this stock
                accuracy = self.price_predictor.train_model(symbol)
                
                if accuracy and accuracy > 0.4:  # At least 40% accuracy
                    self.trained_models[symbol] = {
                        'model': self.price_predictor.model,
                        'scaler': self.price_predictor.scaler,
                        'selector': self.price_predictor.selector,
                        'features': self.price_predictor.features,
                        'threshold': self.price_predictor.best_threshold
                    }
                    trained_stocks.append(symbol)
                    print(f"✓ Trained (Accuracy: {accuracy:.1%})")
                else:
                    print(f"❌ Training failed")
                    
            except Exception as e:
                print(f"❌ Error: {e}")
                continue
        
        if not trained_stocks:
            print("\n❌ No models trained successfully")
            return self._empty_result(initial_capital)
        
        print(f"\n✅ Ready to simulate with {len(trained_stocks)} stocks: {', '.join(trained_stocks)}")
        
        # Run simulation
        return self._run_simulation(trained_stocks, initial_capital, lookback_days)
    
    def _empty_result(self, initial_capital: float) -> Dict:
        """Return empty result structure"""
        return {
            'final_portfolio_value': initial_capital,
            'total_return_percentage': 0.0,
            'initial_capital': initial_capital,
            'final_cash': initial_capital,
            'final_holdings_value': 0.0,
            'trade_log': [],
            'daily_balance_history': [{
                'date': datetime.now().strftime('%Y-%m-%d'),
                'value': initial_capital,
                'cash': initial_capital,
                'holdings_count': 0
            }],
            'active_holdings': {}
        }
    
    def _run_simulation(self, stocks: List[str], initial_capital: float, lookback_days: int) -> Dict:
        """Run the actual trading simulation"""
        print(f"\n{'='*60}")
        print(f"📈 RUNNING SIMULATION")
        print(f"{'='*60}\n")
        
        # Trading parameters - VERY AGGRESSIVE
        MAX_POSITION_SIZE = 0.3  # 30% max per stock
        STOP_LOSS = 0.02  # 2% stop loss
        TAKE_PROFIT = 1.0  # 100% take profit
        MIN_CONFIDENCE = 0.40  # 40% minimum confidence
        
        # Portfolio state
        cash = initial_capital
        holdings = {}  # {symbol: {'qty': int, 'entry_price': float, 'entry_date': str}}
        trades = []
        daily_history = []
        
        # Generate trading dates
        end_date = datetime.now()
        start_date = end_date - timedelta(days=lookback_days)
        trading_dates = pd.date_range(start=start_date, end=end_date, freq='B')  # Business days only
        
        print(f"📅 Simulating {len(trading_dates)} trading days...")
        print(f"   From: {trading_dates[0].strftime('%Y-%m-%d')}")
        print(f"   To:   {trading_dates[-1].strftime('%Y-%m-%d')}\n")
        
        total_trades = 0
        
        for current_date in trading_dates:
            # Step 1: Update holdings with current prices and check exits
            holdings_value = 0.0
            to_sell = []
            
            for symbol, position in holdings.items():
                # Get current price
                hist_data = self.historical_data[symbol]
                price_on_date = hist_data[hist_data.index <= current_date]
                
                if len(price_on_date) == 0:
                    continue
                
                current_price = float(price_on_date['Close'].iloc[-1])
                position_value = position['qty'] * current_price
                holdings_value += position_value
                
                # Calculate P&L
                entry_price = position['entry_price']
                pnl_pct = (current_price - entry_price) / entry_price
                
                # Exit conditions
                should_exit = False
                exit_reason = ""
                
                if pnl_pct <= -STOP_LOSS:
                    should_exit = True
                    exit_reason = "STOP_LOSS"
                elif pnl_pct >= TAKE_PROFIT:
                    should_exit = True
                    exit_reason = "TAKE_PROFIT"
                
                if should_exit:
                    # Sell position
                    sell_value = position_value
                    cash += sell_value
                    total_trades += 1
                    
                    trades.append({
                        'date': current_date.strftime('%Y-%m-%d'),
                        'ticker': symbol,
                        'action': 'SELL',
                        'price': round(current_price, 2),
                        'quantity': position['qty'],
                        'value': round(sell_value, 2),
                        'reason': exit_reason,
                        'pnl_percent': round(pnl_pct * 100, 2)
                    })
                    
                    print(f"💰 SELL {symbol}: {position['qty']} @ ₹{current_price:.2f} | P&L: {pnl_pct*100:+.2f}% ({exit_reason})")
                    to_sell.append(symbol)
            
            # Remove sold positions
            for symbol in to_sell:
                del holdings[symbol]
            
            # Step 2: Look for buy opportunities
            if cash > 1000:  # Only if we have enough cash
                buy_signals = []
                
                for symbol in stocks:
                    # Skip if already holding
                    if symbol in holdings:
                        continue
                    
                    # Get prediction for this date
                    prediction = self._predict_for_date(symbol, current_date)
                    
                    if prediction and prediction['prediction'] == 'UP':
                        confidence = prediction['confidence']
                        
                        # AGGRESSIVE FILTER: Just need UP prediction with 40%+ confidence
                        if confidence >= MIN_CONFIDENCE:
                            # Get current price
                            hist_data = self.historical_data[symbol]
                            price_on_date = hist_data[hist_data.index <= current_date]
                            
                            if len(price_on_date) > 0:
                                current_price = float(price_on_date['Close'].iloc[-1])
                                
                                buy_signals.append({
                                    'symbol': symbol,
                                    'price': current_price,
                                    'confidence': confidence
                                })
                
                # Execute buys (highest confidence first)
                if buy_signals:
                    buy_signals.sort(key=lambda x: x['confidence'], reverse=True)
                    
                    for signal in buy_signals:
                        if cash < 1000:
                            break
                        
                        # Calculate position size
                        total_portfolio = cash + holdings_value
                        max_invest = min(total_portfolio * MAX_POSITION_SIZE, cash * 0.8)
                        
                        qty = int(max_invest / signal['price'])
                        
                        if qty > 0:
                            cost = qty * signal['price']
                            cash -= cost
                            total_trades += 1
                            
                            holdings[signal['symbol']] = {
                                'qty': qty,
                                'entry_price': signal['price'],
                                'entry_date': current_date.strftime('%Y-%m-%d')
                            }
                            
                            trades.append({
                                'date': current_date.strftime('%Y-%m-%d'),
                                'ticker': signal['symbol'],
                                'action': 'BUY',
                                'price': round(signal['price'], 2),
                                'quantity': qty,
                                'value': round(cost, 2),
                                'signal': 'UP',
                                'confidence': round(signal['confidence'], 3)
                            })
                            
                            print(f"🔵 BUY  {signal['symbol']}: {qty} @ ₹{signal['price']:.2f} | Conf: {signal['confidence']:.1%}")
            
            # Step 3: Record daily portfolio value
            total_value = cash + holdings_value
            daily_history.append({
                'date': current_date.strftime('%Y-%m-%d'),
                'value': round(total_value, 2),
                'cash': round(cash, 2),
                'holdings_count': len(holdings)
            })
        
        # Final portfolio valuation
        final_holdings_value = 0.0
        active_holdings = {}
        
        for symbol, position in holdings.items():
            hist_data = self.historical_data[symbol]
            final_price = float(hist_data['Close'].iloc[-1])
            position_value = position['qty'] * final_price
            final_holdings_value += position_value
            
            active_holdings[symbol] = {
                'quantity': position['qty'],
                'entry_price': round(position['entry_price'], 2),
                'current_price': round(final_price, 2),
                'value': round(position_value, 2),
                'pnl_percent': round((final_price - position['entry_price']) / position['entry_price'] * 100, 2)
            }
        
        final_value = cash + final_holdings_value
        total_return = (final_value - initial_capital) / initial_capital * 100
        
        # Print summary
        print(f"\n{'='*60}")
        print(f"📊 SIMULATION COMPLETE")
        print(f"{'='*60}")
        print(f"💰 Final Value:      ₹{final_value:,.2f}")
        print(f"📈 Total Return:     {total_return:+.2f}%")
        print(f"💵 Cash:             ₹{cash:,.2f}")
        print(f"📦 Holdings Value:   ₹{final_holdings_value:,.2f}")
        print(f"🔄 Total Trades:     {total_trades}")
        print(f"🎯 Active Positions: {len(holdings)}")
        print(f"{'='*60}\n")
        
        return {
            'final_portfolio_value': round(final_value, 2),
            'total_return_percentage': round(total_return, 2),
            'initial_capital': initial_capital,
            'final_cash': round(cash, 2),
            'final_holdings_value': round(final_holdings_value, 2),
            'total_trades': total_trades,
            'trade_log': trades,
            'daily_balance_history': daily_history,
            'active_holdings': active_holdings
        }
    
    def _predict_for_date(self, symbol: str, date: datetime) -> Dict:
        """Get price prediction for a specific stock on a specific date"""
        try:
            model_info = self.trained_models.get(symbol)
            if not model_info:
                return None
            
            # Get historical data up to this date
            hist_data = self.historical_data[symbol]
            data_up_to_date = hist_data[hist_data.index <= date].copy()
            
            if len(data_up_to_date) < 30:  # Need enough history
                return None
            
            # Prepare features (using a fresh predictor to avoid state issues)
            from services.price_pred import OptimizedPricePredictor
            temp_predictor = OptimizedPricePredictor(self.config, verbose=False)
            df_with_features = temp_predictor.prepare_features(data_up_to_date, symbol)
            
            if df_with_features.empty:
                return None
            
            # Get the features for the latest date
            features = model_info['features']
            if not all(f in df_with_features.columns for f in features):
                return None
            
            X = df_with_features[features].iloc[-1:].values
            X_scaled = model_info['scaler'].transform(X)
            X_selected = model_info['selector'].transform(X_scaled)
            
            # Make prediction
            prob_up = model_info['model'].predict_proba(X_selected)[0, 1]
            pred = 'UP' if prob_up >= model_info['threshold'] else 'DOWN'
            confidence = prob_up if pred == 'UP' else (1 - prob_up)
            
            return {
                'prediction': pred,
                'confidence': float(confidence),
                'probability_up': float(prob_up)
            }
            
        except Exception as e:
            return None

