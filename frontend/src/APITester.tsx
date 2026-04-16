import React, { useState } from "react";

export function APITester({ label, onCall }: { label: string, onCall: () => Promise<any> }) {
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const res = await onCall();
      setResult(res);
    } catch (e: any) {
      setResult({ error: e.message });
    }
    setLoading(false);
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <button onClick={handleClick} disabled={loading}>
        {loading ? 'Loading...' : `Call ${label}`}
      </button>
      <pre style={{ background: '#222', color: '#0f0', padding: 8, marginTop: 8, maxHeight: 300, overflow: 'auto' }}>
        {result ? JSON.stringify(result, null, 2) : 'No response yet.'}
      </pre>
    </div>
  );
}