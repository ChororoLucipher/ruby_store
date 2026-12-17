import * as inventoryService from '../services/inventoryService.js';

export async function listInventory(req, res) {
  const data = await inventoryService.listInventory(req.validated.query);
  res.json({ data });
}

export async function listMovements(req, res) {
  const movements = await inventoryService.listMovements(req.validated.query);
  res.json({ data: { movements } });
}

export async function listDeliveries(req, res) {
  const data = await inventoryService.listDeliveries(req.validated.query);
  res.json({ data });
}

export async function createDelivery(req, res) {
  const delivery = await inventoryService.createDelivery(req.body, req.user.id);
  res.status(201).json({ data: { delivery } });
}

export async function listSuppliers(req, res) {
  const suppliers = await inventoryService.listSuppliers();
  res.json({ data: { suppliers } });
}
