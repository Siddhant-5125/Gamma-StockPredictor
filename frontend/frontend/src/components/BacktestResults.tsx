import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { useState } from "react";

interface Trade {
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  date: string;
  reason: string;
}

interface ModelResult {
  modelName: string;
  groqModel: string;
  trades: Trade[];
  dailyPortfolioValue: { date: string; value: number; cash: number; positions: any[] }[];
  summary: {
    initialCapital: number;
    finalValue: number;
    totalReturn: number;
    totalReturnPercent: string;
    numberOfTrades: number;
    winRate: string;
    maxDrawdown: string;
    sharpeRatio: string;
  };
}

interface BacktestData {
  success: boolean;
  results: ModelResult[];
  winner: ModelResult;
}

interface Props {
  data: BacktestData | null;
}

const getModelColor = (modelName: string) => {
  const lowerName = modelName.toLowerCase();
  if (lowerName.includes('llama')) return '#4d6bfe';
  if (lowerName.includes('gpt') || lowerName.includes('openai')) return '#ff6b35';
  if (lowerName.includes('claude')) return '#8b5cf6';
  if (lowerName.includes('ml-model') || lowerName.includes('custom')) return '#10b981'; // Green for ML model
  return '#6b7280';
};

export default function BacktestResults({ data }: Props) {
  const [selectedModel, setSelectedModel] = useState<string | null>(null); // ADD THIS LINE
  
  console.log('BacktestResults received data:', data); // DEBUG

  if (!data) {
    return (
      <div className="p-8 text-center">
        <div className="animate-pulse">
          <div className="text-xl font-bold mb-2">Running Backtest...</div>
          <p className="text-gray-500">Please wait while AI models analyze the market data</p>
        </div>
      </div>
    );
  }

  if (!data.success) {
    return (
      <div className="p-8 text-center">
        <div className="text-red-600 text-xl font-bold mb-2">Backtest Failed</div>
        <p className="text-gray-500">No backtest results available</p>
      </div>
    );
  }

  const { results, winner } = data;
  console.log('Results:', results); // DEBUG
  console.log('Winner:', winner); 
  
  const currentModel = selectedModel 
    ? results.find(r => r.modelName === selectedModel) 
    : results[0];

  if (!currentModel) return null;

  // Rest of the component...

  // Combine all models' portfolio values for comparison chart
  const combinedChartData: any[] = [];
  const allDates = new Set<string>();
  
  results.forEach(model => {
    model.dailyPortfolioValue.forEach(d => {
      allDates.add(new Date(d.date).toISOString().split('T')[0]);
    });
  });
  
  Array.from(allDates).sort().forEach(dateStr => {
    const dataPoint: any = { date: new Date(dateStr).getTime() };
    
    results.forEach(model => {
      const dayData = model.dailyPortfolioValue.find(
        d => new Date(d.date).toISOString().split('T')[0] === dateStr
      );
      if (dayData) {
        dataPoint[model.modelName] = dayData.value;
      }
    });
    
    combinedChartData.push(dataPoint);
  });

  return (
    <div className="flex-1 p-6 overflow-y-auto bg-gray-50">
      {/* Winner Banner */}
      <div className="mb-6 p-4 bg-gradient-to-r from-yellow-100 to-yellow-50 border-2 border-yellow-400 rounded">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-yellow-800 font-semibold">🏆 BEST PERFORMER</div>
            <div className="text-2xl font-bold text-yellow-900">{winner.modelName}</div>
            <div className="text-sm text-yellow-700">
              Return: {winner.summary.totalReturnPercent} | Trades: {winner.summary.numberOfTrades} | Win Rate: {winner.summary.winRate}
            </div>
          </div>
          <div className="text-4xl font-bold text-yellow-600">
            ₹{winner.summary.finalValue.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Model Selector */}
      <div className="mb-6 flex gap-2">
        {results.map(model => (
          <button
            key={model.modelName}
            onClick={() => setSelectedModel(model.modelName)}
            className={`px-4 py-2 font-bold border-2 border-black rounded ${
              (selectedModel || results[0].modelName) === model.modelName
                ? 'text-white'
                : 'bg-white text-black hover:bg-gray-100'
            }`}
            style={{
              backgroundColor: (selectedModel || results[0].modelName) === model.modelName 
                ? getModelColor(model.modelName) 
                : undefined
            }}
          >
            {model.modelName}
          </button>
        ))}
      </div>

      {/* Comparison Chart - All Models */}
      <div className="bg-white border-2 border-black p-4 rounded mb-6">
        <h3 className="text-lg font-bold mb-4">Portfolio Comparison - All Models</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={combinedChartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="date" 
              type="number"
              domain={['auto', 'auto']}
              tickFormatter={(v) => new Date(v).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
            />
            <YAxis tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip 
              labelFormatter={(label) => new Date(label).toLocaleDateString('en-IN')}
              formatter={(value: number) => [`₹${value.toLocaleString()}`, '']}
            />
            <Legend />
            {results.map(model => (
              <Line
                key={model.modelName}
                type="monotone"
                dataKey={model.modelName}
                stroke={getModelColor(model.modelName)}
                strokeWidth={2}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Selected Model Details */}
      <h3 className="text-xl font-bold mb-4" style={{ color: getModelColor(currentModel.modelName) }}>
        {currentModel.modelName} - Detailed Results
      </h3>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Initial Capital</div>
          <div className="text-2xl font-bold">₹{currentModel.summary.initialCapital.toLocaleString()}</div>
        </div>
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Final Value</div>
          <div className="text-2xl font-bold">₹{currentModel.summary.finalValue.toLocaleString()}</div>
        </div>
        <div className={`bg-white border-2 border-black p-4 rounded ${currentModel.summary.totalReturn >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          <div className="text-xs text-gray-600 mb-1">Total Return</div>
          <div className="text-2xl font-bold">{currentModel.summary.totalReturnPercent}</div>
        </div>
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Win Rate</div>
          <div className="text-2xl font-bold">{currentModel.summary.winRate}</div>
        </div>
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Total Trades</div>
          <div className="text-2xl font-bold">{currentModel.summary.numberOfTrades}</div>
        </div>
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Max Drawdown</div>
          <div className="text-2xl font-bold text-red-600">{currentModel.summary.maxDrawdown}</div>
        </div>
        <div className="bg-white border-2 border-black p-4 rounded">
          <div className="text-xs text-gray-600 mb-1">Sharpe Ratio</div>
          <div className="text-2xl font-bold">{currentModel.summary.sharpeRatio}</div>
        </div>
      </div>

      {/* Trades Table */}
      <div className="bg-white border-2 border-black p-4 rounded">
        <h3 className="text-lg font-bold mb-4">Trade History ({currentModel.trades.length} trades)</h3>
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-left">Type</th>
                <th className="p-2 text-left">Symbol</th>
                <th className="p-2 text-right">Quantity</th>
                <th className="p-2 text-right">Price</th>
                <th className="p-2 text-left">Reason</th>
              </tr>
            </thead>
            <tbody>
              {currentModel.trades.map((trade, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">{new Date(trade.date).toLocaleDateString('en-IN')}</td>
                  <td className="p-2">
                    <span className={`px-2 py-1 rounded text-xs font-bold ${trade.type === 'BUY' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {trade.type}
                    </span>
                  </td>
                  <td className="p-2 font-mono">{trade.symbol}</td>
                  <td className="p-2 text-right">{trade.quantity}</td>
                  <td className="p-2 text-right">₹{trade.price.toFixed(2)}</td>
                  <td className="p-2 text-xs text-gray-600">{trade.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}