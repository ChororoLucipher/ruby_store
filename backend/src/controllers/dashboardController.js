import * as dashboardService from '../services/dashboardService.js';

export async function show(req, res) {
  const data = await dashboardService.getDashboard();
  res.json({ data });
}
