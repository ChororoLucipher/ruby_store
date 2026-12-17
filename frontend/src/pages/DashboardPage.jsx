import BusiestHours from '../components/dashboard/BusiestHours.jsx';
import DashboardSkeleton from '../components/dashboard/DashboardSkeleton.jsx';
import RecentSales from '../components/dashboard/RecentSales.jsx';
import StockPanel from '../components/dashboard/StockPanel.jsx';
import TodayCards from '../components/dashboard/TodayCards.jsx';
import TopSellers from '../components/dashboard/TopSellers.jsx';
import TrendChart from '../components/dashboard/TrendChart.jsx';
import LoadState from '../components/ui/LoadState.jsx';
import useLoader from '../hooks/useLoader.js';
import { getDashboard } from '../services/dashboardService.js';
import { formatLongDay, formatTime, greeting } from '../utils/dashboard.js';

export default function DashboardPage() {
  const { data, status, error, reload } = useLoader(getDashboard, 0, 'dashboard');

  return (
    <section>
      <header className="mb-5">
        <h1 className="font-display text-3xl text-ruby-800">
          {data ? greeting(data.now) : 'Dashboard'}
        </h1>
        {data && (
          <p className="mt-1 text-sm text-cocoa">
            {formatLongDay(data.today)} · compared with yesterday until {formatTime(data.now)}
          </p>
        )}
      </header>

      {status === 'error' && data && (
        <div className="mb-4">
          <LoadState status={status} error={error} what="the dashboard" onRetry={reload} />
        </div>
      )}

      {!data ? (
        <LoadState
          status={status}
          error={error}
          what="the dashboard"
          onRetry={reload}
          skeleton={<DashboardSkeleton />}
        />
      ) : (
        <div className="space-y-4">
          <TodayCards periods={data.periods} stock={data.stock} />
          <TrendChart days={data.days} />
          <div className="grid gap-4 lg:grid-cols-2">
            <StockPanel stockAlerts={data.stockAlerts} latestDeliveries={data.latestDeliveries} />
            <TopSellers items={data.topSellers} />
            <RecentSales sales={data.recentSales} today={data.today} />
            <BusiestHours hours={data.busiestHours} />
          </div>
        </div>
      )}
    </section>
  );
}
