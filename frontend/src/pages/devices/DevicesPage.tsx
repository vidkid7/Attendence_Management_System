import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchDevices } from '../../store/slices/devicesSlice';
import { devicesApi } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, Wifi, WifiOff, Activity, MapPin } from 'lucide-react';

export function DevicesPage() {
  const dispatch = useAppDispatch();
  const { devices, loading } = useAppSelector((state) => state.devices);
  const { user } = useAppSelector((state) => state.auth);
  const [showRegister, setShowRegister] = useState(false);
  const [form, setForm] = useState({ deviceIdentifier: '', location: '', firmwareVersion: '' });

  useEffect(() => {
    if (user?.school_id) dispatch(fetchDevices(user.school_id));
  }, [dispatch, user]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await devicesApi.register({ ...form, schoolId: user?.school_id });
      toast.success('Device registered');
      setShowRegister(false);
      if (user?.school_id) dispatch(fetchDevices(user.school_id));
    } catch { toast.error('Failed to register device'); }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'Online': return 'text-green-600';
      case 'Offline': return 'text-red-600';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Devices</h1>
        <button onClick={() => setShowRegister(true)} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg">
          <Plus className="w-4 h-4" /> Register Device
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map((device: any) => (
          <div key={device.id} className="bg-white rounded-xl p-5 shadow-sm border">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                {device.status === 'Online' ? <Wifi className="w-5 h-5 text-green-500" /> : <WifiOff className="w-5 h-5 text-red-500" />}
                <div>
                  <p className="font-semibold">{device.device_identifier}</p>
                  <p className="text-sm text-gray-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{device.location}</p>
                </div>
              </div>
              <span className={`text-sm font-medium ${statusColor(device.status)}`}>{device.status}</span>
            </div>
            {device.last_seen && (
              <p className="text-xs text-gray-400 mt-3">Last seen: {new Date(device.last_seen).toLocaleString()}</p>
            )}
          </div>
        ))}
      </div>

      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Register Device</h3>
            <form onSubmit={handleRegister} className="space-y-3">
              <input placeholder="Device Identifier" value={form.deviceIdentifier} onChange={(e) => setForm({ ...form, deviceIdentifier: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 border rounded-lg" required />
              <input placeholder="Firmware Version" value={form.firmwareVersion} onChange={(e) => setForm({ ...form, firmwareVersion: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowRegister(false)} className="flex-1 py-2 border rounded-lg">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-primary-600 text-white rounded-lg">Register</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
