import { Router } from 'express';
import { getCampusDataset } from '../services/campusService.ts';
import { sseService } from '../services/sseService.ts';

export const publicRoutes = Router();

publicRoutes.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'aiet-campus-navigation-api',
    version: 'v1',
    timestamp: new Date().toISOString(),
  });
});

publicRoutes.get('/campus', (_req, res) => {
  const dataset = getCampusDataset();
  res.json(dataset);
});

publicRoutes.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseService.addClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseService.removeClient(res);
  });
});
