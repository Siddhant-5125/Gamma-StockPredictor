"""
Backtest Service - Single stock backtesting
"""
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import List, Dict, Optional
from dataclasses import dataclass

@dataclass
class BacktestResult:
    total_return: float
    annual_return: float
    sharpe_ratio: float
    max_drawdown: float
    win_rate: float
    total_trades: int
    profitable_trades: int
    trades: List[Dict]
    equity_curve: pd.Series
    metrics: Dict

class BacktestService:
    def __init__(self, config, initial_capital: float = 100000):
        self.config = config
        self.initial_capital = initial_capital
        self.position_size = 0.2
        self.stop_loss = 0.05
        self.take_profit = 0.025
        self.holding_period = 10
        
        from services.sent_an import OptimizedSentimentAnalyzer
        from services.price_pred import OptimizedPricePredictor
        from services.signal_fuser import SignalFuser
        from utils.helpers import get_bse_client
        
        self.sentiment_analyzer = OptimizedSentimentAnalyzer(config)
        self.price_predictor = OptimizedPricePredictor(config)
        self.signal_fuser = SignalFuser(config)
        self.bse_client = get_bse_client(config)
        
        self.trained_models = {}
        self.historical_data_cache = {}
    
    def execute_backtest(self, bse_codes: List[str], start_date: str, end_date: str, strategy: str = "moderate") -> BacktestResult:
        """Execute backtest for multiple stocks"""
        print("🚀 Starting backtest...")
        
        successful_stocks = self._prepare_models_and_data(bse_codes, start_date, end_date)
        if not successful_stocks:
            return self._get_empty_result()
        
        all_trades = []
        cash = self.initial_capital
        positions = {}
        equity_curve = []
        dates = []
        
        start_dt = datetime.strptime(start_date, '%Y-%m-%d')
        end_dt = datetime.strptime(end_date, '%Y-%m-%d')
        trading_dates = self._generate_trading_dates(start_dt, end_dt)
        
        for current_date in trading_dates:
            current_portfolio_value = cash
            positions_to_remove = []
            
            for bse_code, position in positions.items():
                historical_data = self.historical_data_cache.get(bse_code)
                if historical_data is None or current_date not in historical_data.index:
                    continue
                
                try:
                    current_price = float(historical_data.loc[current_date, 'Close'])
                except:
                    continue
                
                position_value = position['shares'] * current_price
                current_portfolio_value += position_value
                positions[bse_code]['current_price'] = current_price
                positions[bse_code]['current_value'] = position_value
                
                if self._should_exit_position(position, current_date):
                    trade = self._close_position(bse_code, position, current_date)
                    if trade:
                        cash += trade['exit_value']
                        all_trades.append(trade)
                        positions_to_remove.append(bse_code)
            
            for bse_code in positions_to_remove:
                del positions[bse_code]
            
            equity_curve.append(current_portfolio_value)
            dates.append(current_date)
            
            if len(positions) < len(successful_stocks) and cash > 1000:
                for bse_code in successful_stocks:
                    if bse_code not in positions:
                        signal = self._generate_signal(bse_code, current_date)
                        if signal and self._should_enter_trade(signal, strategy):
                            trade_size = min(cash * self.position_size, cash * 0.5)
                            if trade_size > 1000:
                                trade = self._enter_position(bse_code, signal, trade_size, current_date)
                                if trade:
                                    cash -= trade['entry_value']
                                    positions[bse_code] = {
                                        'entry_date': current_date,
                                        'entry_price': trade['entry_price'],
                                        'shares': trade['shares'],
                                        'signal': signal,
                                        'stop_loss': trade['stop_loss'],
                                        'take_profit': trade['take_profit'],
                                        'current_price': trade['entry_price']
                                    }
                                    break
        
        for bse_code in list(positions.keys()):
            trade = self._close_position(bse_code, positions[bse_code], end_dt)
            if trade:
                cash += trade['exit_value']
                all_trades.append(trade)
        
        return self._calculate_metrics(all_trades, equity_curve, dates)
    
    def _prepare_models_and_data(self, bse_codes, start_date, end_date):
        """Prepare models and historical data for backtest"""
        successful_stocks = []
        
        for bse_code in bse_codes:
            try:
                if bse_code not in self.config.STOCK_MAPPING:
                    print(f"⚠️ Stock {bse_code} not in mapping, skipping")
                    continue
                
                yahoo_symbol, company_name = self.config.STOCK_MAPPING[bse_code]
                print(f"📊 Preparing {company_name} ({bse_code})...")
                
                # Train model for this stock
                model_result = self.price_predictor.train_model(yahoo_symbol)
                if model_result and model_result.get('model_trained'):
                    self.trained_models[bse_code] = model_result
                    print(f"✅ Model trained for {company_name}")
                else:
                    print(f"❌ Failed to train model for {company_name}")
                    continue
                
                # Get historical data
                import yfinance as yf
                ticker = yf.Ticker(yahoo_symbol)
                hist_data = ticker.history(start=start_date, end=end_date)
                
                if hist_data.empty:
                    print(f"❌ No historical data for {company_name}")
                    continue
                
                self.historical_data_cache[bse_code] = hist_data
                successful_stocks.append(bse_code)
                print(f"✅ Data loaded for {company_name}: {len(hist_data)} days")
                
            except Exception as e:
                print(f"❌ Error preparing {bse_code}: {str(e)}")
                continue
        
        return successful_stocks
    
    def _generate_trading_dates(self, start_dt, end_dt):
        """Generate list of trading dates"""
        dates = []
        current = start_dt
        while current <= end_dt:
            if current.weekday() < 5:  # Monday=0, Friday=4
                dates.append(current)
            current += timedelta(days=1)
        return dates
    
    def _generate_signal(self, bse_code, current_date):
        """Generate trading signal for a stock on a date"""
        try:
            yahoo_symbol, company_name = self.config.STOCK_MAPPING[bse_code]
            
            # Get sentiment
            announcements = self.bse_client.get_corporate_announcements(bse_code, days=7)
            sentiment_result = self.sentiment_analyzer.analyze_news_sentiment(announcements)
            
            # Get price prediction
            price_result = self.price_predictor.predict_next_day(yahoo_symbol)
            
            if not sentiment_result or not price_result:
                return None
            
            # Fuse signals
            fused_signal = self.signal_fuser.fuse_signals(sentiment_result, price_result)
            return fused_signal
            
        except Exception as e:
            return None
    
    def _should_enter_trade(self, signal, strategy):
        """Determine if signal is strong enough to enter trade"""
        action = signal.get('action', 'HOLD').upper()
        strength = signal.get('strength', 'WEAK').upper()
        
        if action == 'HOLD':
            return False
        
        if strategy == 'aggressive':
            return strength in ['WEAK', 'MODERATE', 'STRONG']
        elif strategy == 'moderate':
            return strength in ['MODERATE', 'STRONG']
        elif strategy == 'conservative':
            return strength == 'STRONG'
        
        return False
    
    def _should_exit_position(self, position, current_date):
        """Check if position should be exited"""
        # Check holding period
        entry_date = position['entry_date']
        days_held = (current_date - entry_date).days
        if days_held >= self.holding_period:
            return True
        
        # Check stop loss
        current_price = position.get('current_price', position['entry_price'])
        entry_price = position['entry_price']
        
        pnl_pct = (current_price - entry_price) / entry_price
        
        if pnl_pct <= -self.stop_loss:
            return True
        
        # Check take profit
        if pnl_pct >= self.take_profit:
            return True
        
        return False
    
    def _enter_position(self, bse_code, signal, trade_size, entry_date):
        """Enter a new position"""
        try:
            historical_data = self.historical_data_cache.get(bse_code)
            if historical_data is None or entry_date not in historical_data.index:
                return None
            
            entry_price = float(historical_data.loc[entry_date, 'Close'])
            shares = int(trade_size / entry_price)
            
            if shares == 0:
                return None
            
            entry_value = shares * entry_price
            
            return {
                'type': 'ENTRY',
                'bse_code': bse_code,
                'entry_date': entry_date.strftime('%Y-%m-%d'),
                'entry_price': entry_price,
                'shares': shares,
                'entry_value': entry_value,
                'signal': signal.get('action', 'BUY'),
                'stop_loss': entry_price * (1 - self.stop_loss),
                'take_profit': entry_price * (1 + self.take_profit)
            }
        except Exception as e:
            return None
    
    def _close_position(self, bse_code, position, exit_date):
        """Close an existing position"""
        try:
            historical_data = self.historical_data_cache.get(bse_code)
            if historical_data is None or exit_date not in historical_data.index:
                return None
            
            exit_price = float(historical_data.loc[exit_date, 'Close'])
            shares = position['shares']
            exit_value = shares * exit_price
            
            entry_price = position['entry_price']
            pnl = exit_value - (shares * entry_price)
            pnl_pct = (exit_price - entry_price) / entry_price * 100
            
            return {
                'type': 'EXIT',
                'bse_code': bse_code,
                'entry_date': position['entry_date'].strftime('%Y-%m-%d') if hasattr(position['entry_date'], 'strftime') else position['entry_date'],
                'exit_date': exit_date.strftime('%Y-%m-%d'),
                'entry_price': entry_price,
                'exit_price': exit_price,
                'shares': shares,
                'entry_value': shares * entry_price,
                'exit_value': exit_value,
                'pnl': pnl,
                'pnl_pct': pnl_pct,
                'holding_days': (exit_date - position['entry_date']).days if hasattr(position['entry_date'], 'strftime') else 0
            }
        except Exception as e:
            return None
    
    def _calculate_metrics(self, trades, equity_curve, dates):
        """Calculate backtest performance metrics"""
        if not trades:
            return self._get_empty_result()
        
        # Calculate returns
        final_value = equity_curve[-1] if equity_curve else self.initial_capital
        total_return = ((final_value - self.initial_capital) / self.initial_capital) * 100
        
        # Calculate annual return (assuming 252 trading days per year)
        days = len(dates)
        years = days / 252.0
        annual_return = ((final_value / self.initial_capital) ** (1 / years) - 1) * 100 if years > 0 else 0
        
        # Calculate win rate
        profitable_trades = sum(1 for t in trades if t.get('pnl', 0) > 0)
        win_rate = profitable_trades / len(trades) if trades else 0
        
        # Calculate Sharpe ratio
        equity_series = pd.Series(equity_curve, index=dates)
        returns = equity_series.pct_change().dropna()
        sharpe_ratio = (returns.mean() / returns.std()) * np.sqrt(252) if len(returns) > 1 and returns.std() > 0 else 0
        
        # Calculate max drawdown
        cumulative = (1 + returns).cumprod()
        running_max = cumulative.expanding().max()
        drawdown = (cumulative - running_max) / running_max
        max_drawdown = drawdown.min() * 100 if len(drawdown) > 0 else 0
        
        # Additional metrics
        total_pnl = sum(t.get('pnl', 0) for t in trades)
        avg_trade_pnl = total_pnl / len(trades) if trades else 0
        
        metrics = {
            'final_portfolio_value': final_value,
            'total_pnl': total_pnl,
            'avg_trade_pnl': avg_trade_pnl,
            'winning_trades': profitable_trades,
            'losing_trades': len(trades) - profitable_trades,
            'days_analyzed': len(dates)
        }
        
        return BacktestResult(
            total_return=total_return,
            annual_return=annual_return,
            sharpe_ratio=sharpe_ratio,
            max_drawdown=max_drawdown,
            win_rate=win_rate,
            total_trades=len(trades),
            profitable_trades=profitable_trades,
            trades=trades,
            equity_curve=equity_series,
            metrics=metrics
        )
    
    def _get_empty_result(self):
        return BacktestResult(
            total_return=0.0, annual_return=0.0, sharpe_ratio=0.0,
            max_drawdown=0.0, win_rate=0.0, total_trades=0,
            profitable_trades=0, trades=[], equity_curve=pd.Series(),
            metrics={'final_portfolio_value': self.initial_capital, 'total_pnl': 0}
        )
