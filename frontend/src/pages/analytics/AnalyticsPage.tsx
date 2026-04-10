import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchDashboard, fetchTrends } from '../../store/slices/analyticsSlice';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, BarElement } from 'chart.js';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

ChartJS.register(BarElement);

export function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { dashboard, trends, loading } = useAppSelector((state) => state.analytics);
  const { user } = useAppSelector((state) => state.auth);
  const [period, setPeriod] = useState('week');

  useEffect(() => {
    dispatch(fetchDashboard());
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - (period === 'week' ? 7 : 30) * 86400000).toISOString().split('T')[0];
    dispatch(fetchTrends({ entityType: 'school', entityId: user?.school_id || '', startDate, endDate }));
  }, [dispatch, period, user]);

  const trendData = {
    labels: trends.map((t: any) => t.date),
    datasets: [{
      label: 'Attendance %',
      data: trends.map((t: any) => t.percentage),
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      fill: true,
      tension: 0.4,
    }],
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <div className="flex gap-2">
          {['week', 'month'].map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-sm ${period === p ? 'bg-primary-600 text-white' : 'bg-gray-100'}`}>
              {p === 'week' ? '7 Days' : '30 Days'}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-sm border">
        <h3 className="text-lg font-semibold mb-4">Attendance Trend</h3>
        {trends.length > 0 ? (
          <Line data={trendData} options={{ responsive: true, scales: { y: { min: 0, max: 100 } } }} />
        ) : (
          <p className="text-gray-400 text-center py-8">No trend data available</p>
        )}
      </div>

      {dashboard && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-5 shadow-sm border text-center">
            <p className="text-sm text-gray-500">Average Attendance</p>
            <p className="text-3xl font-bold mt-2">{dashboard.attendanceRate || 0}%</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border text-center">
            <p className="text-sm text-gray-500">Total Sessions</p>
            <p className="text-3xl font-bold mt-2">{dashboard.totalSessions || 0}</p>
          </div>
          <div className="bg-white rounded-xl p-5 shadow-sm border text-center">
            <p className="text-sm text-gray-500">Trend</p>
            <div className="flex items-center justify-center mt-2">
              {dashboard.trend === 'Improving' ? <TrendingUp className="w-8 h-8 text-green-500" /> :
               dashboard.trend === 'Declining' ? <TrendingDown className="w-8 h-8 text-red-500" /> :
               <Minus className="w-8 h-8 text-gray-400" />}
              <span className="text-lg ml-2">{dashboard.trend || 'Stable'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
