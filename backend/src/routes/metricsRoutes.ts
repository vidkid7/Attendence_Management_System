import { Router, Request, Response } from 'express';
import { register, collectDefaultMetrics, Counter, Histogram } from 'prom-client';

// Collect default Node.js metrics
collectDefaultMetrics({ prefix: 'attendance_' });

// Custom metrics
export const httpRequestsTotal = new Counter({
  name: 'attendance_http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

export const httpRequestDuration = new Histogram({
  name: 'attendance_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

export const attendanceScansTotal = new Counter({
  name: 'attendance_scans_total',
  help: 'Total attendance scans processed',
  labelNames: ['status', 'method'],
});

export const activeWebSocketConnections = new Counter({
  name: 'attendance_websocket_connections_total',
  help: 'Total WebSocket connections',
  labelNames: ['action'],
});

// Metrics middleware
export function metricsMiddleware(req: Request, res: Response, next: Function) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route?.path || req.path;

    httpRequestsTotal.inc({
      method: req.method,
      route,
      status: res.statusCode.toString(),
    });

    httpRequestDuration.observe(
      { method: req.method, route, status: res.statusCode.toString() },
      duration,
    );
  });

  next();
}

// Metrics endpoint
const router = Router();
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (error) {
    res.status(500).json({ error: 'Failed to collect metrics' });
  }
});

export default router;
