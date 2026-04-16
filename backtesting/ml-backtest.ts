import { getHistoricalData } from '../market/stock.ts';

const ML_PRICE_PATH = '/api/v1/price';
const ML_HEALTH_PATH = '/api/v1/health';
const LOCAL_ML_ORIGIN = 'http://localhost:5000';
const MAX_RETRIES = 2;
const RETRY_BACKOFF_MS = 300;
const REQUEST_TIMEOUT_MS = 8000;

interface MLBacktestConfig {
  symbols: string[];
  initialCapital: number;
  startDate: Date;
  endDate: Date;
  mlApiUrl: string;
}

interface Trade {
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  date: Date;
  reason: string;
}

interface MLBacktestResult {
  modelName: string;
  groqModel: string;
  trades: Trade[];
  dailyPortfolioValue: { date: Date; value: number; cash: number; positions: any[] }[];
  finalValue: number;
  totalReturn: number;
  totalReturnPercent: number;
  numberOfTrades: number;
  winRate: number;
  maxDrawdown: number;
  sharpeRatio: number;
}

interface SymbolSeries {
  dates: Date[];
  prices: number[];
}

interface MlEndpoints {
  baseOrigin: string;
  healthUrl: string;
  priceUrl: string;
}

class MlIntegrationError extends Error {
  details: Record<string, unknown>;

  constructor(details: Record<string, unknown>) {
    super(typeof details.message === 'string' ? details.message : 'ML integration error');
    this.name = 'MlIntegrationError';
    this.details = details;
  }
}

export function normalizeBaseOrigin(configuredBaseUrl: string): string {
  const trimmed = configuredBaseUrl?.trim();
  if (!trimmed) {
    throw new MlIntegrationError({
      stage: 'config_validation',
      base_url: configuredBaseUrl,
      message: 'Malformed ML base URL: value is empty',
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new MlIntegrationError({
      stage: 'config_validation',
      base_url: configuredBaseUrl,
      message: `Malformed ML base URL: ${trimmed}`,
    });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new MlIntegrationError({
      stage: 'config_validation',
      base_url: configuredBaseUrl,
      message: `Malformed ML base URL protocol: ${parsed.protocol}`,
    });
  }

  return parsed.origin;
}

export function buildMlUrls(configuredBaseUrl: string): MlEndpoints {
  const baseOrigin = normalizeBaseOrigin(configuredBaseUrl);
  return {
    baseOrigin,
    healthUrl: new URL(ML_HEALTH_PATH, baseOrigin).toString(),
    priceUrl: new URL(ML_PRICE_PATH, baseOrigin).toString(),
  };
}

function isNgrokOffline(body: string): boolean {
  const lowered = body.toLowerCase();
  return lowered.includes('err_ngrok_3200') || (lowered.includes('endpoint') && lowered.includes('is offline'));
}

function snippet(text: string, max = 220): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isTransientNetworkError(error: unknown): boolean {
  const msg = String((error as any)?.message || error || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('connection reset') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('socket hang up') ||
    msg.includes('networkerror')
  );
}

async function fetchWithRetries(url: string, init: RequestInit, retries = MAX_RETRIES): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (response.status >= 400 && response.status < 500) {
        return response;
      }

      return response;
    } catch (error) {
      clearTimeout(timer);
      const canRetry = attempt < retries && isTransientNetworkError(error);
      if (!canRetry) throw error;
      await sleep(RETRY_BACKOFF_MS * (attempt + 1));
    }
  }

  throw new Error('Retry loop ended unexpectedly');
}

async function preflightHealth(endpoints: MlEndpoints): Promise<void> {
  const healthResponse = await fetchWithRetries(endpoints.healthUrl, { method: 'GET' });
  const healthBody = await healthResponse.text();
  const offline = isNgrokOffline(healthBody);

  console.log('[ML] normalized base_url:', endpoints.baseOrigin);
  console.log('[ML] final health_url:', endpoints.healthUrl);
  console.log('[ML] final price_url:', endpoints.priceUrl);
  console.log('[ML] health status:', healthResponse.status);
  console.log('[ML] health snippet:', snippet(healthBody));

  if (!healthResponse.ok || offline) {
    throw new MlIntegrationError({
      stage: 'health_check',
      base_url: endpoints.baseOrigin,
      health_url: endpoints.healthUrl,
      status: healthResponse.status,
      is_ngrok_offline: offline,
      message: offline
        ? 'Tunnel offline or backend unreachable. Restart ngrok tunnel and update BASE_URL.'
        : 'Tunnel offline or backend unreachable',
    });
  }
}

function parseDirectionScore(payload: unknown): number {
  const record = (payload ?? {}) as Record<string, unknown>;
  const prediction = String(record.prediction || '').toUpperCase();
  const confidence = Number(record.confidence ?? record.probability ?? 0.5);
  const boundedConfidence = Number.isFinite(confidence) ? Math.min(Math.max(confidence, 0), 1) : 0.5;

  if (prediction === 'UP' || prediction === 'BUY' || prediction === 'BULLISH') {
    return 0.5 + boundedConfidence;
  }

  if (prediction === 'DOWN' || prediction === 'SELL' || prediction === 'BEARISH') {
    return Math.max(0.05, 0.5 - boundedConfidence);
  }

  return 0.5;
}

async function callPriceEndpoint(endpoints: MlEndpoints, symbol: string): Promise<unknown> {
  const method = 'POST';
  const headers = { 'Content-Type': 'application/json' };
  const requestBody = { symbol };

  let response: Response;
  try {
    response = await fetchWithRetries(
      endpoints.priceUrl,
      {
        method,
        headers,
        body: JSON.stringify(requestBody),
      },
      MAX_RETRIES
    );
  } catch (error) {
    throw new MlIntegrationError({
      stage: 'price_call',
      base_url: endpoints.baseOrigin,
      price_url: endpoints.priceUrl,
      method,
      request_headers: headers,
      request_body: requestBody,
      status: null,
      is_ngrok_offline: false,
      message: `Network/runtime error while calling ML endpoint: ${String((error as any)?.message || error)}`,
    });
  }

  const text = await response.text();
  const offline = isNgrokOffline(text);

  console.log('[ML] price status:', response.status);
  console.log('[ML] price snippet:', snippet(text));

  if (!response.ok || offline) {
    throw new MlIntegrationError({
      stage: 'price_call',
      base_url: endpoints.baseOrigin,
      price_url: endpoints.priceUrl,
      method,
      request_headers: headers,
      request_body: requestBody,
      status: response.status,
      is_ngrok_offline: offline,
      message: offline
        ? 'Tunnel offline or backend unreachable. Restart ngrok tunnel and update BASE_URL.'
        : 'ML price endpoint returned non-success status',
    });
  }

  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    throw new MlIntegrationError({
      stage: 'price_call',
      base_url: endpoints.baseOrigin,
      price_url: endpoints.priceUrl,
      method,
      request_headers: headers,
      request_body: requestBody,
      status: response.status,
      is_ngrok_offline: false,
      message: 'ML endpoint returned invalid JSON',
    });
  }

  if (parsed == null || (typeof parsed === 'object' && Object.keys(parsed as Record<string, unknown>).length === 0)) {
    throw new MlIntegrationError({
      stage: 'price_call',
      base_url: endpoints.baseOrigin,
      price_url: endpoints.priceUrl,
      method,
      request_headers: headers,
      request_body: requestBody,
      status: response.status,
      is_ngrok_offline: false,
      message: 'ML endpoint returned null/empty JSON response',
    });
  }

  return parsed;
}

export async function runMLBacktest(config: MLBacktestConfig): Promise<MLBacktestResult> {
  const { symbols, initialCapital, startDate, endDate } = config;

  console.log('\n[ML] Running ML backtest...');

  const endpoints = buildMlUrls(LOCAL_ML_ORIGIN);
  await preflightHealth(endpoints);

  const symbolSeries = new Map<string, SymbolSeries>();
  for (const symbol of symbols) {
    const data = await getHistoricalData(symbol, '1day', 300);
    const filtered = data.rawData.filter((d: any) => {
      const dt = new Date(d.datetime);
      return dt >= startDate && dt <= endDate;
    });

    if (!filtered.length) continue;

    symbolSeries.set(symbol, {
      dates: filtered.map((d: any) => new Date(d.datetime)),
      prices: filtered.map((d: any) => parseFloat(d.close)),
    });
  }

  if (!symbolSeries.size) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      health_url: endpoints.healthUrl,
      message: 'No historical data available for ML backtest date range',
    });
  }

  const scores = new Map<string, number>();
  const payloadBySymbol = new Map<string, unknown>();
  for (const symbol of symbolSeries.keys()) {
    const payload = await callPriceEndpoint(endpoints, symbol);
    payloadBySymbol.set(symbol, payload);
    scores.set(symbol, parseDirectionScore(payload));
  }

  const positiveTotal = Array.from(scores.values()).reduce((acc, s) => acc + Math.max(s, 0), 0);
  const weights = new Map<string, number>();
  const activeSymbols = Array.from(scores.keys());

  for (const symbol of activeSymbols) {
    const raw = Math.max(scores.get(symbol) || 0, 0);
    const weight = positiveTotal > 0 ? raw / positiveTotal : (1 / activeSymbols.length);
    weights.set(symbol, weight);
  }

  const allDates = new Set<string>();
  for (const series of symbolSeries.values()) {
    series.dates.forEach(d => {
      const key = d.toISOString().split('T')[0];
      if (key) allDates.add(key);
    });
  }
  const sortedDates = Array.from(allDates).sort().map(d => new Date(d));

  if (!sortedDates.length) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      message: 'No market dates available after filtering historical data',
    });
  }

  const trades: Trade[] = [];
  const positions = new Map<string, { quantity: number; avgPrice: number }>();
  const dailyPortfolioValue: { date: Date; value: number; cash: number; positions: any[] }[] = [];

  let cash = initialCapital;
  const entryDate = sortedDates[0];
  if (!entryDate) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      message: 'No entry date available for ML backtest',
    });
  }
  const entryDateKey = entryDate.toISOString().split('T')[0];
  if (!entryDateKey) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      message: 'Invalid entry date key for ML backtest',
    });
  }

  for (const symbol of activeSymbols) {
    const series = symbolSeries.get(symbol)!;
    const priceIdx = series.dates.findIndex(d => d.toISOString().split('T')[0] === entryDateKey);
    if (priceIdx < 0) continue;

    const entryPrice = series.prices[priceIdx];
    if (typeof entryPrice !== 'number' || !Number.isFinite(entryPrice) || entryPrice <= 0) continue;
    const allocation = initialCapital * (weights.get(symbol) || 0);
    const quantity = Math.floor(allocation / entryPrice);
    if (quantity <= 0) continue;

    const cost = quantity * entryPrice;
    cash -= cost;
    positions.set(symbol, { quantity, avgPrice: entryPrice });

    const mlPayload = payloadBySymbol.get(symbol) as Record<string, unknown>;
    trades.push({
      symbol,
      type: 'BUY',
      quantity,
      price: entryPrice,
      date: new Date(entryDate),
      reason: `ML prediction=${String(mlPayload?.prediction || 'unknown')} confidence=${String(mlPayload?.confidence ?? mlPayload?.probability ?? 'n/a')}`,
    });
  }

  for (const currentDate of sortedDates) {
    const dateKey = currentDate.toISOString().split('T')[0];
    let positionsValue = 0;
    const currentPositions: any[] = [];

    for (const [symbol, position] of positions) {
      const series = symbolSeries.get(symbol);
      if (!series) continue;

      const idx = series.dates.findIndex(d => d.toISOString().split('T')[0] === dateKey);
      if (idx < 0) continue;

      const currentPrice = series.prices[idx];
      if (typeof currentPrice !== 'number' || !Number.isFinite(currentPrice)) continue;
      const value = currentPrice * position.quantity;
      positionsValue += value;

      currentPositions.push({
        symbol,
        quantity: position.quantity,
        entryPrice: position.avgPrice,
        currentPrice,
        value,
        pnl: (currentPrice - position.avgPrice) * position.quantity,
      });
    }

    dailyPortfolioValue.push({
      date: currentDate,
      value: cash + positionsValue,
      cash,
      positions: currentPositions,
    });
  }

  const exitDate = sortedDates[sortedDates.length - 1];
  if (!exitDate) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      message: 'No exit date available for ML backtest',
    });
  }
  const exitKey = exitDate.toISOString().split('T')[0];
  if (!exitKey) {
    throw new MlIntegrationError({
      stage: 'data_load',
      base_url: endpoints.baseOrigin,
      message: 'Invalid exit date key for ML backtest',
    });
  }

  for (const [symbol, position] of positions) {
    const series = symbolSeries.get(symbol);
    if (!series) continue;

    const idx = series.dates.findIndex(d => d.toISOString().split('T')[0] === exitKey);
    if (idx < 0) continue;

    const exitPrice = series.prices[idx];
    if (typeof exitPrice !== 'number' || !Number.isFinite(exitPrice)) continue;
    cash += exitPrice * position.quantity;

    trades.push({
      symbol,
      type: 'SELL',
      quantity: position.quantity,
      price: exitPrice,
      date: new Date(exitDate),
      reason: 'End of backtest liquidation',
    });
  }

  const finalValue = cash;
  const totalReturn = finalValue - initialCapital;
  const totalReturnPercent = (totalReturn / initialCapital) * 100;

  const buyTrades = trades.filter(t => t.type === 'BUY');
  const sellTrades = trades.filter(t => t.type === 'SELL');
  const winningTrades = sellTrades.filter(sellTrade => {
    const buyTrade = buyTrades.find(bt => bt.symbol === sellTrade.symbol && bt.date < sellTrade.date);
    return !!buyTrade && sellTrade.price > buyTrade.price;
  });
  const winRate = sellTrades.length > 0 ? (winningTrades.length / sellTrades.length) * 100 : 0;

  let maxValue = initialCapital;
  let maxDrawdown = 0;
  for (const day of dailyPortfolioValue) {
    if (day.value > maxValue) maxValue = day.value;
    const drawdown = ((maxValue - day.value) / maxValue) * 100;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
  }

  const returns = dailyPortfolioValue
    .map((day, i) => {
      if (i === 0) return 0;
      const prev = dailyPortfolioValue[i - 1];
      if (!prev || prev.value === 0) return 0;
      return (day.value - prev.value) / prev.value;
    })
    .slice(1);

  const avgReturn = returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const stdDev = returns.length
    ? Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length)
    : 0;
  const sharpeRatio = stdDev !== 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;

  console.log(`[ML] final portfolio: ${finalValue.toFixed(2)} (${totalReturnPercent.toFixed(2)}%)`);

  return {
    modelName: 'ML-Model',
    groqModel: 'custom-ml-model',
    trades,
    dailyPortfolioValue,
    finalValue,
    totalReturn,
    totalReturnPercent,
    numberOfTrades: trades.length,
    winRate,
    maxDrawdown,
    sharpeRatio,
  };
}
