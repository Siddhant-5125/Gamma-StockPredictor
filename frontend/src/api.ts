const BASE = 'http://localhost:3000';

export async function getLeaderboard() {
  return fetch(`${BASE}/leaderboard`).then(r => r.json());
}

export async function tradeAll(symbols = ['AAPL', 'NVDA', 'TSLA']) {
  return fetch(`${BASE}/trade-all`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbols })
  }).then(r => r.json());
}

export async function initialize(initialCash = 100000) {
  return fetch(`${BASE}/initialize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initialCash })
  }).then(r => r.json());
}

export async function reset() {
  return fetch(`${BASE}/reset`, { method: 'POST' }).then(r => r.json());
}