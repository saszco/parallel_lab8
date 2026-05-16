import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { runServerData, runClientData, info } from './api.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const DEFAULT_SIZES = '100,200,400,600,800,1000';

export default function App() {
  const [mode, setMode] = useState('server-data');
  const [sizesText, setSizesText] = useState(DEFAULT_SIZES);
  const [threads, setThreads] = useState(0);
  const [singleSize, setSingleSize] = useState(500);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);
  const [serverInfo, setServerInfo] = useState(null);

  useEffect(() => {
    info().then(setServerInfo).catch(() => setServerInfo(null));
  }, []);

  const run = async (size) => {
    const opts = { size, threads: Number(threads) || 0 };
    return mode === 'server-data' ? runServerData(opts) : runClientData(opts);
  };

  const runOnce = async () => {
    setBusy(true);
    setError('');
    setStatus(`Запуск ${mode} для N=${singleSize}…`);
    try {
      const r = await run(Number(singleSize));
      setResults((prev) => [...prev, { ...r, mode }]);
      setStatus(`Готово: compute ${r.computeMs.toFixed(1)} ms, round-trip ${r.totalRoundTripMs.toFixed(1)} ms`);
    } catch (e) {
      setError(String(e.message || e));
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  const runBenchmark = async () => {
    const sizes = sizesText
      .split(/[,\s]+/)
      .map((x) => parseInt(x, 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (sizes.length === 0) {
      setError('Введіть хоча б один розмір');
      return;
    }
    setBusy(true);
    setError('');
    const collected = [];
    try {
      for (const n of sizes) {
        setStatus(`Запуск ${mode} для N=${n}…`);
        const r = await run(n);
        collected.push({ ...r, mode });
        setResults((prev) => [...prev, { ...r, mode }]);
      }
      setStatus(`Бенчмарк завершено: ${sizes.length} розмірів`);
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const clearResults = () => {
    setResults([]);
    setStatus('');
    setError('');
  };

  const chartData = buildChartData(results);

  return (
    <div className="app">
      <div className="panel">
        <div className="row">
          <div className="field">
            <label>Режим</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)} disabled={busy}>
              <option value="server-data">Дані на сервері</option>
              <option value="client-data">Дані на клієнті</option>
            </select>
          </div>
          <div className="field">
            <label>Кількість потоків (0 = всі ядра)</label>
            <input
              type="number"
              min="0"
              value={threads}
              onChange={(e) => setThreads(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="field">
            <label>Одиничний прогон, N</label>
            <input
              type="number"
              min="2"
              value={singleSize}
              onChange={(e) => setSingleSize(e.target.value)}
              disabled={busy}
            />
          </div>
          <button onClick={runOnce} disabled={busy}>Запустити один</button>
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <div className="field" style={{ flex: 1 }}>
            <label>Розміри N</label>
            <input
              type="text"
              value={sizesText}
              onChange={(e) => setSizesText(e.target.value)}
              disabled={busy}
              style={{ width: '100%' }}
            />
          </div>
          <button onClick={runBenchmark} disabled={busy}>Запустити бенчмарк</button>
          <button className="secondary" onClick={clearResults} disabled={busy}>Очистити</button>
        </div>

        <div className="status" style={{ marginTop: 8 }}>
          {error ? <span className="error">{error}</span> : status}
        </div>
      </div>

      {results.length > 0 && (
        <>
          <div className="panel">
            <Line data={chartData} options={chartOptions} />
          </div>
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Режим</th>
                  <th>N</th>
                  <th>Потоків</th>
                  <th>Генерація (мс)</th>
                  <th>Передача (мс)</th>
                  <th>Обчислення (мс)</th>
                  <th>Сервер total (мс)</th>
                  <th>Round-trip (мс)</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, idx) => (
                  <tr key={idx}>
                    <td>{idx + 1}</td>
                    <td>{r.mode}</td>
                    <td>{r.size}</td>
                    <td>{r.threads}</td>
                    <td>{fmt(r.clientGenerationMs ?? r.generationMs)}</td>
                    <td>{fmt(r.uploadMs)}</td>
                    <td>{fmt(r.computeMs)}</td>
                    <td>{fmt(r.totalServerMs)}</td>
                    <td>{fmt(r.totalRoundTripMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function fmt(v) {
  if (v === undefined || v === null || v === '') return '—';
  return Number(v).toFixed(1);
}

function buildChartData(results) {
  const sizes = Array.from(new Set(results.map((r) => r.size))).sort((a, b) => a - b);

  const seriesFor = (mode, key) => sizes.map((n) => {
    const item = results.find((r) => r.size === n && r.mode === mode);
    return item ? Number(item[key]) : null;
  });

  return {
    labels: sizes.map(String),
    datasets: [
      {
        label: 'server-data: compute',
        data: seriesFor('server-data', 'computeMs'),
        borderColor: '#60a5fa',
        backgroundColor: '#60a5fa'
      },
      {
        label: 'server-data: round-trip',
        data: seriesFor('server-data', 'totalRoundTripMs'),
        borderColor: '#1d4ed8',
        backgroundColor: '#1d4ed8',
        borderDash: [4, 4]
      },
      {
        label: 'client-data: compute',
        data: seriesFor('client-data', 'computeMs'),
        borderColor: '#fbbf24',
        backgroundColor: '#fbbf24'
      },
      {
        label: 'client-data: round-trip',
        data: seriesFor('client-data', 'totalRoundTripMs'),
        borderColor: '#b45309',
        backgroundColor: '#b45309',
        borderDash: [4, 4]
      }
    ].filter((d) => d.data.some((v) => v !== null))
  };
}

const chartOptions = {
  responsive: true,
  plugins: {
    legend: { labels: { color: '#e5e7eb' } },
    title: { display: true, text: 'Час виконання, мс', color: '#e5e7eb' }
  },
  scales: {
    x: { ticks: { color: '#9ca3af' }, title: { display: true, text: 'Розмір N', color: '#9ca3af' } },
    y: { ticks: { color: '#9ca3af' }, title: { display: true, text: 'мс', color: '#9ca3af' } }
  }
};
