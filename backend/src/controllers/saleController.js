import * as saleService from '../services/saleService.js';

export async function list(req, res) {
  const data = await saleService.listSales(req.validated.query.date);
  res.json({ data });
}

export async function create(req, res) {
  const sale = await saleService.createSale(req.body, req.user.id);
  res.status(201).json({ data: { sale } });
}

export async function voidSale(req, res) {
  const sale = await saleService.voidSale(req.validated.params.id, req.body.reason, req.user.id);
  res.json({ data: { sale } });
}

export async function listCustomers(req, res) {
  const customers = await saleService.listCustomers();
  res.json({ data: { customers } });
}

export async function history(req, res) {
  const data = await saleService.listSaleHistory(req.validated.query);
  res.json({ data });
}

export async function report(req, res) {
  const { from, to } = req.validated.query;
  const data = await saleService.salesReport(from, to);
  res.json({ data });
}
