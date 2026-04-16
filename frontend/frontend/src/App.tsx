import { useEffect, useState } from "react";
import PerformanceChart from "./components/PerformanceChart";
import RecentInvocations from "./components/RecentInvocations";
import BacktestResults from "./components/BacktestResults";
import Navbar from "./components/Navbar";

const BACKEND_URL = "http://localhost:3000";

function ChartSkeleton() {
  return (
    <div className="relative w-full flex flex-1 border-r-2 border-black">
      <div className="absolute left-1/2 top-2 -translate-x-1/2 z-10">
        <div className="h-4 w-48 rounded bg-gray-300 animate-pulse" />
      </div>
      <div className="w-full h-full flex items-center justify-center p-8">
        <div className="w-full h-full rounded bg-linear-to-br from-gray-100 to-gray-200 animate-pulse" />
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="hidden md:block md:w-[280px] lg:w-[320px] xl:w-[380px] 2xl:w-[500px] shrink-0 bg-surface md:overflow-hidden">
      <div className="flex h-full flex-col gap-4 overflow-y-auto p-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="px-2 py-2">
            <div className="flex space-x-2">
              <div className="flex-1">
                <div className="flex justify-between items-center mb-1">
                  <div className="h-4 w-24 rounded bg-gray-300 animate-pulse" />
                  <div className="h-3 w-20 rounded bg-gray-200 animate-pulse" />
                </div>
                <div className="rounded p-3 border border-gray-200 bg-gray-50">
                  <div className="space-y-2">
                    <div className="h-3 w-full rounded bg-gray-200 animate-pulse" />
                    <div className="h-3 w-5/6 rounded bg-gray-200 animate-pulse" />
                    <div className="h-3 w-4/6 rounded bg-gray-200 animate-pulse" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<'live' | 'backtest'>('live');
  const [performanceData, setPerformanceData] = useState<any>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [invocationsData, setInvocationsData] = useState<any[] | null>(null);
  const [backtestData, setBacktestData] = useState<any>(null);
  const [isRunningBacktest, setIsRunningBacktest] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const perfRes = await fetch(`${BACKEND_URL}/performance`);
        const perfData = await perfRes.json();
        setPerformanceData(perfData.data);
        setLastUpdated(perfData.lastUpdated);

        const invocRes = await fetch(`${BACKEND_URL}/invocations?limit=30`);
        const invocData = await invocRes.json();
        setInvocationsData(invocData.data);
      } catch (err) {
        console.error("Error fetching data:", err);
      }
    }

    if (view === 'live') {
      fetchData();
      const interval = setInterval(fetchData, 3 * 60 * 1000);
      return () => clearInterval(interval);
    }
  }, [view]);

//   const runBacktest = async () => {
//   setIsRunningBacktest(true);
//   try {
//     console.log('Starting backtest request...');
//     const response = await fetch(`${BACKEND_URL}/backtest`, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         symbols: ['TCS.NS', 'INFY.NS', 'RELIANCE.NS'],
//         initialCapital: 100000,
//         daysBack: 60
//       })
//     });
    
//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }
    
//     const data = await response.json();
//     console.log('Backtest response received:', data);
//     console.log('Number of results:', data.results?.length);
//     console.log('Winner:', data.winner?.modelName);
    
//     setBacktestData(data);
//     setView('backtest');
//   } catch (err) {
//     console.error("Error running backtest:", err);
//     alert(`Failed to run backtest: ${err.message}\nCheck console for details.`);
//   } finally {
//     setIsRunningBacktest(false);
//   }
// };

  const runBacktest = async () => {
  setIsRunningBacktest(true);
  try {
    console.log('Starting backtest request...');
    const response = await fetch(`${BACKEND_URL}/backtest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    symbols: ['SBIN.NS', 'NTPC.NS', 'HCLTECH.NS'], // Changed stocks
    initialCapital: 100000,
    daysBack: 60
  })
});
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Backtest response received:', data);
    console.log('Number of results:', data.results?.length);
    console.log('Winner:', data.winner?.modelName);
    
    setBacktestData(data);
    setView('backtest');
  } catch (err) {
    console.error("Error running backtest:", err);
    alert(`Failed to run backtest: ${err.message}\nCheck console for details.`);
  } finally {
    setIsRunningBacktest(false);
  }
};

  const loading = !performanceData || !invocationsData;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-linear-to-b from-gray-50 to-gray-100 text-gray-900 font-[system-ui]">
      <Navbar />
      
      {/* View Toggle */}
      <div className="border-b-2 border-black bg-white px-4 py-3 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setView('live')}
            className={`px-4 py-2 font-bold border-2 border-black rounded ${
              view === 'live' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            Live Trading
          </button>
          <button
            onClick={() => setView('backtest')}
            className={`px-4 py-2 font-bold border-2 border-black rounded ${
              view === 'backtest' ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            Backtest Results
          </button>
        </div>
        
        {view === 'backtest' && (
          <button
            onClick={runBacktest}
            disabled={isRunningBacktest}
            className="px-4 py-2 font-bold border-2 border-black rounded bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50"
          >
            {isRunningBacktest ? 'Running...' : 'Run New Backtest'}
          </button>
        )}
      </div>

      {view === 'live' ? (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {loading ? (
            <>
              <ChartSkeleton />
              <ListSkeleton />
            </>
          ) : (
            <>
              <PerformanceChart data={performanceData} />
              <RecentInvocations data={invocationsData} />
            </>
          )}
        </div>
      ) : (
        <BacktestResults data={backtestData} />
      )}

      {lastUpdated && view === 'live' && (
        <div className="py-2 text-sm text-center text-gray-500 border-t-2 border-black">
          Last updated:{" "}
          <span className="font-medium text-gray-700">
            {new Date(lastUpdated).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      )}
    </div>
  );
}