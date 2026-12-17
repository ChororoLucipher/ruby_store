import * as dashboardModel from '../models/dashboardModel.js';

const toPeriod = (period) => ({
  saleCount: Number(period.sale_count),
  revenueCents: Number(period.revenue_cents),
  profitCents: Number(period.profit_cents),
});

export function toDashboardDto(row) {
  return {
    now: row.now,
    today: row.today_date,
    periods: {
      today: toPeriod(row.periods.today),
      yesterdaySoFar: toPeriod(row.periods.yesterday_so_far),
    },
    stock: {
      valueCents: Number(row.stock.value_cents),
      itemsInStock: Number(row.stock.items_in_stock),
      missingCostCount: Number(row.stock.missing_cost_count),
    },
    days: row.days.map((day) => ({
      day: day.day,
      saleCount: Number(day.sale_count),
      revenueCents: Number(day.revenue_cents),
    })),
    stockAlerts: {
      total: Number(row.stock_alerts.total),
      items: row.stock_alerts.items.map((item) => ({
        variantId: item.variant_id,
        productName: item.product_name,
        variantName: item.variant_name,
        stockQuantity: item.stock_quantity,
        status: item.status,
      })),
    },
    latestDeliveries: row.latest_deliveries.map((delivery) => ({
      id: delivery.id,
      receivedOn: delivery.received_on,
      supplierName: delivery.supplier_name,
      totalCents: Number(delivery.total_cents),
    })),
    topSellers: row.top_sellers.map((item) => ({
      variantId: item.variant_id,
      productName: item.product_name,
      variantName: item.variant_name,
      quantity: Number(item.quantity),
      revenueCents: Number(item.revenue_cents),
    })),
    recentSales: row.recent_sales.map((sale) => ({
      id: sale.id,
      number: sale.number,
      status: sale.status,
      paymentMethod: sale.payment_method,
      paymentProvider: sale.payment_provider,
      totalCents: sale.total_cents,
      createdAt: sale.created_at,
      customerName: sale.customer_name,
    })),
    busiestHours: row.busiest_hours.map((hour) => ({
      hour: hour.hour,
      saleCount: Number(hour.sale_count),
      revenueCents: Number(hour.revenue_cents),
    })),
  };
}

export async function getDashboard() {
  return toDashboardDto(await dashboardModel.dashboardSummary());
}
