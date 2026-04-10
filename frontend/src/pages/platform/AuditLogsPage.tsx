import { useEffect, useState } from 'react';
import { useAppSelector } from '../../store/hooks';
import { platformApi } from '../../services/api';
import { Shield, Search } from 'lucide-react';

export function AuditLogsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [logs, setLogs] = useState<any[]>([]);
  const [filters, setFilters] = useState({ page: 1, action: '' });
  const [total, setTotal] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const isPlatformAdmin = user?.role === 'Platform_Admin';
        const res = isPlatformAdmin
          ? await platformApi.getAuditLogs(filters)
          : await platformApi.getTenantAuditLogs(filters);
        setLogs(res.data.data || []);
        setTotal(res.data.total || 0);
      } catch {}
    })();
  }, [filters, user?.role]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Shield className="w-6 h-6 text-amber-400" />
        Audit Logs
      </h1>

      <div className="bg-white rounded-xl p-4 shadow-sm border flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Filter by action..."
            value={filters.action}
            onChange={(e) => setFilters({ ...filters, action: e.target.value, page: 1 })}
            className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No audit logs found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr className="border-b">
                  {['Timestamp', 'User', 'Action', 'Entity', 'IP'].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log: any) => (
                  <tr key={log.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3 text-xs text-gray-600 font-mono">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {log.user_name || log.user_id?.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 font-medium text-sm">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {log.resource_type} {log.resource_id?.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 font-mono">{log.ip_address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {total > 50 && (
        <div className="flex justify-center gap-2">
          <button
            disabled={filters.page === 1}
            onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            className="px-4 py-2 border rounded-lg text-sm disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-sm text-gray-600">Page {filters.page}</span>
          <button
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
