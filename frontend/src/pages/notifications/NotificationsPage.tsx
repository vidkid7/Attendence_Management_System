import { useEffect, useState } from 'react';
import { useAppSelector } from '../../store/hooks';
import { notificationsApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck } from 'lucide-react';

export function NotificationsPage() {
  const { user } = useAppSelector((state) => state.auth);
  const [notifications, setNotifications] = useState<any[]>([]);

  const fetch = async () => {
    try { const res = await notificationsApi.list({}); setNotifications(res.data.data); } catch {}
  };

  useEffect(() => { fetch(); }, []);

  const handleMarkRead = async (id: string) => {
    try { await notificationsApi.markRead(id); fetch(); } catch {}
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Notifications</h1>

      <div className="bg-white rounded-xl shadow-sm border divide-y">
        {notifications.length === 0 && (
          <div className="p-8 text-center text-gray-400">
            <Bell className="w-10 h-10 mx-auto mb-2" />
            <p>No notifications yet</p>
          </div>
        )}
        {notifications.map((n: any) => (
          <div key={n.id} className={`px-5 py-4 flex items-start gap-4 ${n.read_at ? 'bg-white' : 'bg-blue-50/50'}`}>
            <div className="flex-1">
              <p className="font-medium text-sm">{n.title}</p>
              <p className="text-sm text-gray-500 mt-0.5">{n.message}</p>
              <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
            </div>
            {!n.read_at && (
              <button onClick={() => handleMarkRead(n.id)} className="text-primary-600 hover:text-primary-700" title="Mark as read">
                <Check className="w-4 h-4" />
              </button>
            )}
            {n.read_at && <CheckCheck className="w-4 h-4 text-gray-300" />}
          </div>
        ))}
      </div>
    </div>
  );
}
