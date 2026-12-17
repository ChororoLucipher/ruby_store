import { checkHealth } from '../services/healthService.js';

export async function getHealth(req, res) {
  const health = await checkHealth();
  res.status(health.status === 'ok' ? 200 : 503).json({ data: health });
}
