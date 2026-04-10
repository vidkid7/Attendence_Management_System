import { io, Socket } from 'socket.io-client';
import { store } from '../store';
import { addRealtimeRecord } from '../store/slices/attendanceSlice';
import { updateDashboardRealtime } from '../store/slices/analyticsSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import { updateDeviceStatus } from '../store/slices/devicesSlice';

let socket: Socket | null = null;

export function connectSocket() {
  const state = store.getState();
  if (!state.auth.accessToken) return;

  socket = io('/', {
    auth: { token: state.auth.accessToken },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10,
  });

  socket.on('connect', () => {
    console.log('WebSocket connected');
  });

  socket.on('attendance:update', (data) => {
    store.dispatch(addRealtimeRecord(data));
  });

  socket.on('dashboard:update', (data) => {
    store.dispatch(updateDashboardRealtime(data));
  });

  socket.on('notification', (data) => {
    store.dispatch(addNotification(data));
  });

  socket.on('device:status', (data) => {
    store.dispatch(updateDeviceStatus(data));
  });

  socket.on('disconnect', () => {
    console.log('WebSocket disconnected');
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function subscribeDashboard(type: string, id: string) {
  if (socket) socket.emit('subscribe:dashboard', { type, id });
}

export function unsubscribeDashboard(type: string, id: string) {
  if (socket) socket.emit('unsubscribe:dashboard', { type, id });
}

export function subscribeAttendance(params: { sessionId?: string; schoolId?: string }) {
  if (socket) socket.emit('subscribe:attendance', params);
}

export function getSocket(): Socket | null {
  return socket;
}
