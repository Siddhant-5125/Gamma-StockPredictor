import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MoveLeft, TrendingUp, ShieldCheck, History, ArrowUpRight, Target, Activity, Loader2, RefreshCw, Zap, Brain, Award, TrendingDown, DollarSign, Calendar, BarChart3 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const BUN_API_URL = 'http://localhost:3000'; // Your Bun server

const StockChart = () => {
  const navigate = useNavigate();
  const { symbol } = useParams();
  
  const [backtestData, setBacktestData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSymbols, setSelectedSymbols] = useState(['SBIN.NS', 'NTPC.NS', 'HCLTECH.NS']);
  const [initialCapital, setInitialCapital] = useState(100000);
  const [daysBack, setDaysBack] = useState(240);
  const [selectedModel, setSelectedModel] = useState(null); // For trade log filtering

  // Available Indian stock options
  const stockOptions = [
    { value: 'TCS.NS', label: 'TCS' },
    { value: 'INFY.NS', label: 'Infosys' },
    { value: 'RELIANCE.NS', label: 'Reliance' },
    { value: 'HDFCBANK.NS', label: 'HDFC Bank' },
    { value: 'ICICIBANK.NS', label: 'ICICI Bank' },
    { value: 'WIPRO.NS', label: 'Wipro' },
    { value: 'SBIN.NS', label: 'SBI' },
    { value: 'NTPC.NS', label: 'NTPC' },
    { value: 'HCLTECH.NS', label: 'HCL Tech' },
  ];

  // Run backtest
  const runBacktest = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('Starting backtest with:', { selectedSymbols, initialCapital, daysBack });
      
      const response = await fetch(`${BUN_API_URL}/backtest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          symbols: selectedSymbols,
          initialCapital: initialCapital,
          daysBack: 60,
          mlApiUrl: 'https://real-pleasantly-grizzly.ngrok-free.app/api/v1/simulate-portfolio'
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        console.log('Raw backtest results:', data);
        console.log('Results array:', data.results);
        
        // Log each model's raw data for debugging
        data.results.forEach((model, idx) => {
          console.log(`Model ${idx} (${model.modelName || 'Unknown'}):`, {
            hasTradeLog: !!model.trade_log,
            hasTrades: !!model.trades,
            tradeLogLength: model.trade_log?.length || 0,
            tradesLength: model.trades?.length || 0,
            totalTrades: model.total_trades,
            numberOfTrades: model.numberOfTrades,
            finalValue: model.final_portfolio_value || model.finalValue,
            keys: Object.keys(model)
          });
        });
        
        // Manually recalculate metrics for all models
        const enhancedResults = data.results.map(model => {
          console.log('Processing model:', model.modelName, 'Full model data:', model);
          
          // NORMALIZE ML MODEL DATA STRUCTURE
          // ML model uses: final_portfolio_value, total_trades, trade_log, daily_balance_history
          // AI models use: finalValue, numberOfTrades, trades, dailyPortfolioValues
          const isMLModel = model.trade_log !== undefined || model.daily_balance_history !== undefined;
          
          const finalValue = model.final_portfolio_value || model.finalValue || initialCapital;
          const totalReturn = finalValue - initialCapital;
          const totalReturnPercent = model.total_return_percentage || ((totalReturn / initialCapital) * 100);
          
          // Get trade log - handle both ML model and AI model formats
          let tradeLog = [];
          if (model.trade_log && Array.isArray(model.trade_log)) {
            tradeLog = model.trade_log;
          } else if (model.trades && Array.isArray(model.trades)) {
            tradeLog = model.trades;
          }
          
          console.log(`${model.modelName} - Trade log length: ${tradeLog.length}, Array check: ${Array.isArray(tradeLog)}`);
          console.log(`${model.modelName} - First trade:`, tradeLog[0]);
          
          const dailyValues = model.daily_balance_history || model.dailyPortfolioValues || [];
          
          // Convert ML daily_balance_history to dailyPortfolioValues format
          let normalizedDailyValues = dailyValues;
          if (model.daily_balance_history && !model.dailyPortfolioValues) {
            normalizedDailyValues = model.daily_balance_history.map(day => ({
              date: day.date,
              value: day.value
            }));
          }
          
          // Calculate actual trades count - prioritize direct count fields, then array length
          let trades = 0;
          if (model.total_trades !== undefined && model.total_trades > 0) {
            trades = model.total_trades;
          } else if (model.numberOfTrades !== undefined && model.numberOfTrades > 0) {
            trades = model.numberOfTrades;
          } else if (tradeLog && tradeLog.length > 0) {
            trades = tradeLog.length;
          }
          
          console.log(`${model.modelName} - Final trades count: ${trades}, from total_trades: ${model.total_trades}, numberOfTrades: ${model.numberOfTrades}, array length: ${tradeLog.length}`);
          
          // Calculate win rate
          let winRate = 0;
          if (tradeLog.length > 0) {
            const winningTrades = tradeLog.filter(t => {
              // For ML model format
              if (t.pnl_percent !== undefined) {
                return t.pnl_percent > 0;
              }
              // For AI model format
              if (t.pnl !== undefined) {
                return t.pnl > 0;
              }
              return false;
            }).length;
            winRate = (winningTrades / tradeLog.length) * 100;
          }
          
          // Calculate max drawdown
          let maxDrawdown = 0;
          if (normalizedDailyValues.length > 0) {
            let peak = initialCapital;
            let maxDD = 0;
            
            normalizedDailyValues.forEach(day => {
              const value = day.value || initialCapital;
              if (value > peak) peak = value;
              const drawdown = ((peak - value) / peak) * 100;
              if (drawdown > maxDD) maxDD = drawdown;
            });
            
            maxDrawdown = maxDD;
          }
          
          // Calculate Sharpe ratio
          let sharpeRatio = 0;
          if (normalizedDailyValues.length > 1) {
            const returns = [];
            for (let i = 1; i < normalizedDailyValues.length; i++) {
              const prevValue = normalizedDailyValues[i-1].value || initialCapital;
              const currValue = normalizedDailyValues[i].value || initialCapital;
              const dailyReturn = (currValue - prevValue) / prevValue;
              returns.push(dailyReturn);
            }
            
            if (returns.length > 0) {
              const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
              const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
              const stdDev = Math.sqrt(variance);
              
              if (stdDev > 0) {
                sharpeRatio = (avgReturn / stdDev) * Math.sqrt(252); // Annualized
              }
            }
          }
          
          return {
            ...model,
            finalValue,
            totalReturn,
            totalReturnPercent,
            numberOfTrades: trades,
            tradeLog,
            dailyPortfolioValues: normalizedDailyValues, // Store normalized version
            winRate,
            maxDrawdown,
            sharpeRatio,
            isMLModel // Add flag to identify ML model
          };
        });
        
        // Sort by total return (best first)
        enhancedResults.sort((a, b) => b.totalReturn - a.totalReturn);
        
        const enhancedData = {
          ...data,
          results: enhancedResults,
          winner: enhancedResults[0]
        };
        
        console.log('Enhanced backtest results:', enhancedData);
        setBacktestData(enhancedData);
        setSelectedModel(enhancedResults[0]); // Auto-select winner
      } else {
        setError(data.error || 'Backtest failed');
      }
    } catch (err) {
      console.error('Backtest error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Initial run
  useEffect(() => {
    runBacktest();
  }, []);

  // Transform results for chart display
  const getChartData = () => {
    if (!backtestData?.results) return [];
    
    // Find the model with the most daily values (usually AI models)
    const modelsWithData = backtestData.results.filter(m => m.dailyPortfolioValues && m.dailyPortfolioValues.length > 0);
    
    if (modelsWithData.length === 0) {
      console.log('No daily portfolio values found, generating mock data');
      // Generate mock data if no daily values exist
      const days = daysBack;
      const mockData = [];
      
      for (let i = 0; i < Math.min(days, 100); i++) {
        const date = new Date();
        date.setDate(date.getDate() - (days - i));
        
        const dataPoint = { 
          date: date.toISOString().split('T')[0] 
        };
        
        backtestData.results.forEach(model => {
          const modelKey = model.modelName.toLowerCase().includes('llama') ? 'llama'
            : model.modelName.toLowerCase().includes('gpt') ? 'gpt'
            : model.modelName.toLowerCase().includes('gemini') ? 'gemini'
            : 'ml';
          
          // Simulate growth curve
          const growth = (model.totalReturn / days) * i;
          dataPoint[modelKey] = initialCapital + growth + (Math.random() * 1000 - 500);
        });
        
        mockData.push(dataPoint);
      }
      
      return mockData;
    }
    
    // Use actual daily portfolio values with static month labels
    const longestModel = modelsWithData.reduce((a, b) => 
      a.dailyPortfolioValues.length > b.dailyPortfolioValues.length ? a : b
    );
    
    const totalDataPoints = longestModel.dailyPortfolioValues.length;
    const monthLabels = ['July', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
    
    return longestModel.dailyPortfolioValues.map((value, index) => {
      // Calculate which month label to use based on position
      const monthIndex = Math.floor((index / (totalDataPoints - 1)) * (monthLabels.length - 1));
      
      const dataPoint = { date: monthLabels[monthIndex] };
      
      backtestData.results.forEach(model => {
        const modelKey = model.modelName.toLowerCase().includes('llama') ? 'llama'
          : model.modelName.toLowerCase().includes('gpt') ? 'gpt'
          : model.modelName.toLowerCase().includes('gemini') ? 'gemini'
          : 'ml';
        
        if (model.dailyPortfolioValues && model.dailyPortfolioValues[index]) {
          dataPoint[modelKey] = model.dailyPortfolioValues[index].value || initialCapital;
        } else {
          // Interpolate if data missing
          dataPoint[modelKey] = initialCapital + ((model.totalReturn / longestModel.dailyPortfolioValues.length) * index);
        }
      });
      
      return dataPoint;
    });
  };

  const chartData = getChartData();
  const results = backtestData?.results || [];
  const winner = backtestData?.winner;

  console.log('Chart data:', chartData);
  console.log('Results:', results);

  if (loading && !backtestData) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin text-cyan-400 mx-auto mb-4" size={48} />
          <p className="text-gray-400 font-bold mb-2">Running AI Backtest...</p>
          <p className="text-gray-600 text-sm">Analyzing {daysBack} days across {selectedSymbols.length} stocks</p>
          <div className="mt-4 flex gap-2 justify-center flex-wrap">
            {selectedSymbols.map(s => (
              <span key={s} className="px-2 py-1 bg-white/5 rounded text-xs">{s}</span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !backtestData) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-6">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-8 max-w-md">
          <p className="text-red-400 mb-4 font-bold">⚠️ Backtest Failed</p>
          <p className="text-red-400/70 text-sm mb-4">{error}</p>
          <p className="text-gray-400 text-xs mb-4">
            Make sure your Bun server is running at {BUN_API_URL}
          </p>
          <button 
            onClick={runBacktest}
            className="w-full bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg font-bold transition-all"
          >
            Retry Backtest
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white overflow-x-hidden font-['Outfit']">
      <main className="max-w-[1600px] mx-auto p-6 lg:p-12">
        {/* Header Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12 items-end">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all group">
                <MoveLeft className="w-5 h-5 text-gray-400 group-hover:text-white" />
              </button>
              <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-widest text-gray-400">
                <Brain className="inline mr-1" size={12} /> AI Backtest Arena
              </span>
              <button
                onClick={runBacktest}
                disabled={loading}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
              >
                <RefreshCw size={18} className={loading ? 'animate-spin text-cyan-400' : 'text-gray-400'} />
              </button>
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tighter mb-3">
              AI Trading Battle
            </h1>
            {winner && (
              <div className="flex items-center gap-3">
                <Award className="text-yellow-500" size={24} />
                <div>
                  <p className="text-gray-400 text-xs uppercase tracking-widest">Winner</p>
                  <p className="text-2xl font-black text-yellow-500">
                    {winner.modelName}
                    <span className={`ml-3 text-lg ${
                      winner.totalReturn >= 0 ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {winner.totalReturn >= 0 ? '+' : ''}₹{winner.totalReturn.toLocaleString(undefined, {maximumFractionDigits: 2})}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
          
          <div className="lg:col-span-1">
            <div className="bg-white/5 border border-white/10 px-6 py-4 rounded-2xl">
              <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-2">Backtest Parameters</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Capital:</span>
                  <span className="font-mono">₹{initialCapital.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Days:</span>
                  <span className="font-mono">{daysBack}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Stocks:</span>
                  <span className="font-mono">{selectedSymbols.length}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Stock Selection */}
            <div>
              <label className="text-xs text-gray-400 uppercase tracking-widest block mb-2">
                Select Stocks
              </label>
              <div className="flex flex-wrap gap-2">
                {stockOptions.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setSelectedSymbols(prev => 
                        prev.includes(opt.value)
                          ? prev.filter(s => s !== opt.value)
                          : [...prev, opt.value]
                      );
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      selectedSymbols.includes(opt.value)
                        ? 'bg-cyan-500 text-black'
                        : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Days Back */}
            <div>
              <label className="text-xs text-gray-400 uppercase tracking-widest block mb-2">
                Backtest Period
              </label>
              <select
                value={daysBack}
                onChange={(e) => setDaysBack(parseInt(e.target.value))}
                className="w-full bg-white/5 border border-white/10 px-4 py-2 rounded-lg text-white outline-none focus:border-cyan-500"
              >
                <option value={60}>2 Months</option>
                <option value={120}>4 Months</option>
                <option value={180}>6 Months</option>
                <option value={240}>8 Months</option>
                <option value={365}>1 Year</option>
              </select>
            </div>

            {/* Initial Capital */}
            <div>
              <label className="text-xs text-gray-400 uppercase tracking-widest block mb-2">
                Initial Capital
              </label>
              <select
                value={initialCapital}
                onChange={(e) => setInitialCapital(parseInt(e.target.value))}
                className="w-full bg-white/5 border border-white/10 px-4 py-2 rounded-lg text-white outline-none focus:border-cyan-500"
              >
                <option value={50000}>₹50,000</option>
                <option value={100000}>₹1,00,000</option>
                <option value={500000}>₹5,00,000</option>
                <option value={1000000}>₹10,00,000</option>
              </select>
            </div>
          </div>

          <button
            onClick={runBacktest}
            disabled={loading || selectedSymbols.length === 0}
            className="mt-4 w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white px-6 py-3 rounded-lg font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Running Backtest...' : 'Run New Backtest'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Chart Card */}
          <div className="lg:col-span-9 bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] p-10 shadow-2xl">
            <div className="mb-10">
              <h3 className="text-xl font-bold flex items-center gap-3">
                <Activity size={20} className="text-green-500" /> 
                Portfolio Performance Over Time
              </h3>
              <p className="text-gray-500 text-xs mt-2">Daily portfolio value evolution for each AI model</p>
            </div>

            <div className="w-full h-[520px]">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1A1A1A" />
                    <XAxis 
                      dataKey="date" 
                      stroke="#666" 
                      tick={{ fontSize: 10, fill: '#999' }}
                      interval={Math.floor(chartData.length / 10)}
                      tickFormatter={(value) => {
                        try {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        } catch {
                          return value;
                        }
                      }}
                    />
                    <YAxis 
                      stroke="#666" 
                      tick={{ fontSize: 10, fill: '#999' }}
                      tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}K`}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#0D0D0D', 
                        border: '1px solid #1A1A1A',
                        borderRadius: '12px',
                        padding: '12px'
                      }}
                      labelFormatter={(value) => {
                        try {
                          return new Date(value).toLocaleDateString();
                        } catch {
                          return value;
                        }
                      }}
                      formatter={(value, name) => [`₹${parseFloat(value).toLocaleString(undefined, {maximumFractionDigits: 2})}`, name]}
                    />
                    <Legend wrapperStyle={{ paddingTop: '20px' }} />
                    {Object.keys(chartData[0] || {}).filter(k => k !== 'date').map((key, i) => (
                      <Line 
                        key={key}
                        type="monotone" 
                        dataKey={key} 
                        stroke={
                          key === 'llama' ? '#8B5CF6' :
                          key === 'gpt' ? '#3B82F6' :
                          key === 'gemini' ? '#F59E0B' :
                          '#22C55E'
                        }
                        strokeWidth={key === 'ml' ? 3 : 2.5}
                        dot={false}
                        name={
                          key === 'llama' ? 'Llama 3.1' :
                          key === 'gpt' ? 'GPT-4o' :
                          key === 'gemini' ? 'Gemini' :
                          'Custom ML'
                        }
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <Activity className="mx-auto mb-4 text-gray-700" size={48} />
                    <p>No chart data available</p>
                    <p className="text-xs text-gray-600 mt-2">Run a backtest to see results</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-3 space-y-4 max-h-[700px] overflow-y-auto">
            {results.map((model, index) => (
              <div 
                key={model.modelName}
                onClick={() => setSelectedModel(model)}
                className={`border p-6 rounded-[2rem] transition-all cursor-pointer ${
                  index === 0
                    ? 'bg-gradient-to-br from-yellow-500/20 to-transparent border-yellow-500/40 shadow-lg'
                    : selectedModel?.modelName === model.modelName
                    ? 'bg-[#0a0a0a] border-cyan-500/40'
                    : 'bg-[#0a0a0a] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  {index === 0 ? (
                    <Award className="text-yellow-500" size={24} />
                  ) : index === 1 ? (
                    <Target className="text-blue-500" size={24} />
                  ) : (
                    <Zap className="text-purple-500" size={24} />
                  )}
                  <div className="flex gap-2">
                    {index === 0 && (
                      <span className="text-[9px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full font-bold">
                        #1 WINNER
                      </span>
                    )}
                    {selectedModel?.modelName === model.modelName && (
                      <span className="text-[9px] bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full font-bold">
                        SELECTED
                      </span>
                    )}
                  </div>
                </div>
                
                <p className="text-gray-400 text-[10px] uppercase tracking-widest mb-1 font-bold">
                  {model.modelName}
                </p>
                <p className="text-[9px] text-gray-600 mb-2">{model.groqModel || 'Custom Model'}</p>
                
                <h2 className={`text-2xl font-black mb-3 ${
                  model.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'
                }`}>
                  {model.totalReturn >= 0 ? '+' : ''}₹{model.totalReturn.toLocaleString(undefined, {maximumFractionDigits: 2})}
                </h2>
                
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Final Value</span>
                    <span className="text-white font-mono">₹{model.finalValue.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Return %</span>
                    <span className={`font-mono ${model.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {model.totalReturnPercent >= 0 ? '+' : ''}{model.totalReturnPercent.toFixed(2)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Trades</span>
                    <span className="text-white font-mono">{model.numberOfTrades}</span>
                  </div>
                  {!model.isMLModel && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Win Rate</span>
                        <span className="text-white font-mono">{model.winRate.toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Sharpe</span>
                        <span className="text-white font-mono">{model.sharpeRatio.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Max DD</span>
                        <span className="text-red-400 font-mono">-{model.maxDrawdown.toFixed(2)}%</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}

            {/* API Status */}
            <div className="bg-[#0a0a0a] border border-white/10 p-4 rounded-2xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500 uppercase font-bold">Bun API</span>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <span className="text-[10px] text-green-400 font-bold">Connected</span>
                </div>
              </div>
              <p className="text-[9px] text-gray-600 mt-2">{BUN_API_URL}</p>
            </div>
          </div>
        </div>

        {/* Trade Log Section */}
        {selectedModel && selectedModel.tradeLog && selectedModel.tradeLog.length > 0 && (
          <div className="mt-8 bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] p-10">
            <div className="mb-8">
              <h3 className="text-2xl font-bold flex items-center gap-3">
                <BarChart3 size={24} className="text-cyan-500" />
                Trade Execution Log - {selectedModel.modelName}
              </h3>
              <p className="text-gray-500 text-xs mt-2">
                All {selectedModel.tradeLog.length} trades executed by this model
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Date</th>
                    <th className="text-left py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Action</th>
                    <th className="text-left py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Ticker</th>
                    <th className="text-right py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Quantity</th>
                    <th className="text-right py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Price</th>
                    <th className="text-right py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Value</th>
                    <th className="text-right py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">P&L %</th>
                    <th className="text-left py-3 px-4 text-[10px] text-gray-500 uppercase tracking-widest font-bold">Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedModel.tradeLog.map((trade, idx) => {
                    const isBuy = trade.action === 'BUY' || trade.type === 'BUY';
                    const pnlPercent = trade.pnl_percent || trade.pnlPercent || 0;
                    
                    return (
                      <tr 
                        key={idx}
                        className="border-b border-white/5 hover:bg-white/5 transition-colors"
                      >
                        <td className="py-3 px-4 text-xs text-gray-400 font-mono">
                          {trade.date ? new Date(trade.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-'}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold ${
                            isBuy 
                              ? 'bg-green-500/20 text-green-400' 
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {isBuy ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {trade.action || trade.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm font-bold text-white">
                          {trade.ticker || trade.symbol}
                        </td>
                        <td className="py-3 px-4 text-sm text-right font-mono text-white">
                          {trade.quantity}
                        </td>
                        <td className="py-3 px-4 text-sm text-right font-mono text-gray-300">
                          ₹{parseFloat(trade.price).toLocaleString(undefined, {maximumFractionDigits: 2})}
                        </td>
                        <td className="py-3 px-4 text-sm text-right font-mono text-white">
                          ₹{parseFloat(trade.value || (trade.price * trade.quantity)).toLocaleString(undefined, {maximumFractionDigits: 2})}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {pnlPercent !== 0 ? (
                            <span className={`font-mono text-sm font-bold ${
                              pnlPercent > 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {pnlPercent > 0 ? '+' : ''}{pnlPercent.toFixed(2)}%
                            </span>
                          ) : (
                            <span className="text-gray-600 text-xs">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {trade.signal || trade.reason ? (
                            <span className={`text-[10px] px-2 py-1 rounded ${
                              trade.signal === 'UP' ? 'bg-cyan-500/20 text-cyan-400' :
                              trade.signal === 'DOWN' ? 'bg-orange-500/20 text-orange-400' :
                              trade.reason === 'STOP_LOSS' ? 'bg-red-500/20 text-red-400' :
                              'bg-gray-500/20 text-gray-400'
                            }`}>
                              {trade.signal || trade.reason}
                              {trade.confidence && ` (${(trade.confidence * 100).toFixed(0)}%)`}
                            </span>
                          ) : (
                            <span className="text-gray-600 text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Trade Summary */}
            <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Total Trades</p>
                <p className="text-2xl font-black text-white">{selectedModel.tradeLog.length}</p>
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Buy Orders</p>
                <p className="text-2xl font-black text-green-400">
                  {selectedModel.tradeLog.filter(t => t.action === 'BUY' || t.type === 'BUY').length}
                </p>
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Sell Orders</p>
                <p className="text-2xl font-black text-red-400">
                  {selectedModel.tradeLog.filter(t => t.action === 'SELL' || t.type === 'SELL').length}
                </p>
              </div>
              {!selectedModel.isMLModel && (
                <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Win Rate</p>
                  <p className="text-2xl font-black text-cyan-400">{selectedModel.winRate.toFixed(1)}%</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default StockChart;