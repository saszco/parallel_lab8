const BASE = '/api/multiply';

export function generateMatrix(n) {
  const m = new Array(n);
  for (let i = 0; i < n; i++) {
    const row = new Array(n);
    for (let j = 0; j < n; j++) {
      row[j] = Math.random();
    }
    m[i] = row;
  }
  return m;
}

export async function runServerData({ size, threads, returnResult = false }) {
  const t0 = performance.now();
  const url = `${BASE}/server-data?size=${size}&threads=${threads}&returnResult=${returnResult}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const t1 = performance.now();
  return { ...body, totalRoundTripMs: t1 - t0 };
}

export async function runClientData({ size, threads, returnResult = false }) {
  const genStart = performance.now();
  const matrixA = generateMatrix(size);
  const matrixB = generateMatrix(size);
  const genEnd = performance.now();

  const t0 = performance.now();
  const res = await fetch(`${BASE}/client-data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matrixA, matrixB, threads, returnResult })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  const t1 = performance.now();
  return {
    ...body,
    clientGenerationMs: genEnd - genStart,
    totalRoundTripMs: t1 - t0
  };
}

export async function info() {
  const res = await fetch(`${BASE}/info`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
