import type { Response } from 'express';

export type CampusStreamEventType =
  | 'connected'
  | 'campus_update'
  | 'events_update'
  | 'announcements_update'
  | 'closures_update';

class SseService {
  private clients = new Set<Response>();

  addClient(res: Response): void {
    this.clients.add(res);
    this.sendTo(res, 'connected', { timestamp: new Date().toISOString() });
  }

  removeClient(res: Response): void {
    this.clients.delete(res);
  }

  broadcast(event: CampusStreamEventType, payload: Record<string, unknown> = {}): void {
    const data = {
      ...payload,
      timestamp: new Date().toISOString(),
    };
    for (const client of this.clients) {
      this.sendTo(client, event, data);
    }
  }

  private sendTo(res: Response, event: CampusStreamEventType, data: unknown): void {
    try {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch {
      this.clients.delete(res);
    }
  }
}

export const sseService = new SseService();
