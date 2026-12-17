import useHealth from '../hooks/useHealth.js';

export default function DashboardPage() {
  const { data, error, loading } = useHealth();

  return (
    <section>
      <h1 className="mb-4 text-2xl font-semibold">Dashboard</h1>
      <div className="rounded border border-gray-200 bg-white p-4 text-sm">
        <h2 className="mb-2 font-medium">Backend status</h2>
        {loading && <p>Checking connection…</p>}
        {error && <p className="text-red-700">Cannot reach the backend: {error.message}</p>}
        {data && <p className="text-green-700">Connected — API status: {data.status}</p>}
      </div>
    </section>
  );
}
