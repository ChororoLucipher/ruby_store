import { parsePesoToCents } from './money.js';

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_ewallet', label: 'Bank / e-wallet' },
  { value: 'credit', label: 'Credit' },
];

export const PROVIDERS = ['GCash', 'Maya', 'Bank transfer', 'Other'];

export const METHOD_LABELS = {
  cash: 'Cash',
  bank_ewallet: 'Bank / e-wallet',
  credit: 'Credit',
};

// "Cash", "GCash · ref 4521", "Credit · Aling Nena".
export function paymentText(sale) {
  const method = METHOD_LABELS[sale.paymentMethod];
  if (sale.paymentMethod === 'bank_ewallet') {
    return `${sale.paymentProvider} · ref ${sale.paymentReference}`;
  }
  if (sale.paymentMethod === 'credit' && sale.customer) return `${method} · ${sale.customer.name}`;
  return method;
}

export const emptyCheckout = {
  method: 'cash',
  received: '',
  provider: 'GCash',
  reference: '',
  customerName: '',
  customerPhone: '',
};

// The customer whose name matches what was typed (case-insensitive), if any.
export function findCustomer(customers, typedName) {
  const name = typedName.trim().toLowerCase();
  if (!name) return null;
  return customers.find((customer) => customer.name.trim().toLowerCase() === name) ?? null;
}

// Change to hand back for cash, or null while the amount is missing or short.
export function changeFor(received, totalCents) {
  const cents = parsePesoToCents(received);
  if (cents === null || cents < totalCents) return null;
  return cents - totalCents;
}

// Validates the checkout form and builds the API payload.
export function buildSalePayload(form, { lines, totalCents, note, customers }) {
  const errors = {};
  const payload = {
    items: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
    paymentMethod: form.method,
    expectedTotalCents: totalCents,
    note: note.trim() || null,
  };

  if (form.method === 'cash') {
    const cents = parsePesoToCents(form.received);
    if (cents === null) errors.received = 'Enter the amount received, like 200';
    else if (cents < totalCents) errors.received = 'That is less than the total';
    else payload.amountTenderedCents = cents;
  }

  if (form.method === 'bank_ewallet') {
    payload.paymentProvider = form.provider;
    if (!form.reference.trim()) errors.reference = 'Enter the reference number';
    else payload.paymentReference = form.reference.trim();
  }

  if (form.method === 'credit') {
    const name = form.customerName.trim();
    const existing = findCustomer(customers, name);
    if (!name) errors.customerName = 'Choose or type a customer';
    else if (existing) payload.customerId = existing.id;
    else {
      payload.customerName = name;
      payload.customerPhone = form.customerPhone.trim() || null;
    }
  }

  return { errors, payload };
}
