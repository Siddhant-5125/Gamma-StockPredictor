import React from 'react';
import { APITester } from './APITester';
import { getLeaderboard, tradeAll, initialize, reset } from './api';

export default function App() {
  return (
    <div style={{ padding: 32, fontFamily: 'monospace', background: '#181818', color: '#fff', minHeight: '100vh' }}>
      <h1>Paper Trading Agent API Dashboard</h1>
      <APITester label="Leaderboard (GET /leaderboard)" onCall={getLeaderboard} />
      <APITester label="Trade All (POST /trade-all)" onCall={() => tradeAll()} />
      <APITester label="Initialize Models (POST /initialize)" onCall={() => initialize()} />
      <APITester label="Reset (POST /reset)" onCall={reset} />
    </div>
  );
}