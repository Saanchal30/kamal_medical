import { ensureSeeded } from "./seed";
import {
  listAllOrders,
  listCategories,
  listCustomerSummaries,
  listNotifications,
  listPrescriptions,
  listProductBatches,
  listProducts,
  todayISODate,
} from "./repositories";

export type AnalyticsRange =
  | "today"
  | "7d"
  | "30d"
  | "3m"
  | "year"
  | "custom";

export interface DashboardAnalytics {
  kpis: {
    totalSales: number;
    salesChangePct: number | null;
    totalOrders: number;
    ordersChangePct: number | null;
    totalRevenue: number;
    revenueChangePct: number | null;
    pendingOrders: number;
    completedOrders: number;
    totalProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    expiring30Count: number;
    expiring60Count: number;
    expiredBatchesCount: number;
    totalCustomers: number;
    pendingPrescriptions: number;
    unreadNotifications: number;
  };
  financials: {
    grossSales: number;
    netSales: number;
    totalDiscounts: number;
    totalRefunds: number;
    taxCollected: number;
    totalOrders: number;
    paidOrders: number;
    averageOrderValue: number;
    costTrackedRevenue: number;
    totalCost: number;
    grossProfit: number | null;
  };
  series: {
    daily: Array<{ label: string; sales: number; revenue: number; orders: number }>;
    weekly: Array<{ label: string; sales: number; revenue: number; orders: number }>;
    monthly: Array<{ label: string; sales: number; revenue: number; orders: number }>;
    yearly: Array<{ label: string; sales: number; revenue: number; orders: number }>;
  };
  revenueByProduct: Array<{
    productId: string;
    productName: string;
    sku: string;
    unitsSold: number;
    revenue: number;
    profit: number | null;
  }>;
  revenueByCategory: Array<{
    categoryId: string;
    categoryName: string;
    unitsSold: number;
    revenue: number;
  }>;
  bestSellingProducts: Array<{
    productId: string;
    productName: string;
    unitsSold: number;
    revenue: number;
  }>;
  popularCategories: Array<{
    categoryName: string;
    unitsSold: number;
    revenue: number;
  }>;
}

function getDateWindow(
  range: AnalyticsRange,
  customStart?: string,
  customEnd?: string
): { start: Date; end: Date; prevStart: Date; prevEnd: Date } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  let start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (range === "today") {
    // start is already 00:00 today
  } else if (range === "7d") {
    start.setDate(start.getDate() - 6);
  } else if (range === "30d") {
    start.setDate(start.getDate() - 29);
  } else if (range === "3m") {
    start.setMonth(start.getMonth() - 3);
  } else if (range === "year") {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  } else if (range === "custom" && customStart) {
    start = new Date(`${customStart}T00:00:00`);
    if (customEnd) {
      const parsedEnd = new Date(`${customEnd}T23:59:59.999`);
      if (!Number.isNaN(parsedEnd.getTime())) {
        end.setTime(parsedEnd.getTime());
      }
    }
  }

  const spanMs = Math.max(86400 * 1000, end.getTime() - start.getTime());
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs);
  return { start, end, prevStart, prevEnd };
}

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function getISOWeekLabel(d: Date): string {
  const temp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export async function getDashboardAnalytics(opts?: {
  range?: AnalyticsRange;
  startDate?: string;
  endDate?: string;
}): Promise<DashboardAnalytics> {
  await ensureSeeded();
  const range = opts?.range || "30d";
  const { start, end, prevStart, prevEnd } = getDateWindow(
    range,
    opts?.startDate,
    opts?.endDate
  );

  const [
    orders,
    productResult,
    categories,
    batches,
    customers,
    prescriptions,
    notifications,
  ] = await Promise.all([
    listAllOrders(),
    listProducts({ includeInactive: true, limit: 1000 }),
    listCategories(true),
    listProductBatches(),
    listCustomerSummaries(),
    listPrescriptions(),
    listNotifications(200),
  ]);

  const products = productResult.products;
  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const inRange = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= start.getTime() && t <= end.getTime();
  });
  const inPrev = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevStart.getTime() && t <= prevEnd.getTime();
  });

  // Realized collections strictly from PAID payments minus refunds on non-cancelled orders
  const calcPaidRevenue = (orderList: typeof orders) => {
    let gross = 0;
    let refunds = 0;
    for (const o of orderList) {
      if (o.orderStatus === "CANCELLED") continue;
      const paidPayments = (o.payments || []).filter((p) => p.status === "PAID");
      if (paidPayments.length > 0) {
        gross += paidPayments.reduce((s, p) => s + p.amount, 0);
      } else if (o.paymentStatus === "PAID") {
        gross += o.totalAmount;
      }
      refunds += (o.refunds || []).reduce((s, r) => s + r.amount, 0);
    }
    return { gross, refunds, net: Math.max(0, gross - refunds) };
  };

  // Total Sales = non-cancelled order value; Realized Revenue = actual PAID collections minus refunds
  const calcBookedSales = (orderList: typeof orders) =>
    orderList
      .filter((o) => o.orderStatus !== "CANCELLED" && o.orderStatus !== "REFUNDED")
      .reduce((s, o) => s + o.totalAmount, 0);

  const currentSales = calcBookedSales(inRange);
  const prevSales = calcBookedSales(inPrev);
  const currentRev = calcPaidRevenue(inRange);
  const prevRev = calcPaidRevenue(inPrev);

  const pendingStatuses = new Set([
    "PENDING",
    "CONFIRMED",
    "PRESCRIPTION_VERIFICATION",
    "PROCESSING",
    "READY_FOR_DISPATCH",
    "SHIPPED",
  ]);
  const pendingOrders = orders.filter((o) =>
    pendingStatuses.has(o.orderStatus)
  ).length;
  const completedOrders = orders.filter(
    (o) => o.orderStatus === "DELIVERED"
  ).length;

  const todayStr = todayISODate();
  const in30 = new Date(Date.now() + 30 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);
  const in60 = new Date(Date.now() + 60 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);

  const lowStockProducts = products.filter(
    (p) => p.isActive && p.stock > 0 && p.stock <= p.minStockAlert
  ).length;
  const outOfStockProducts = products.filter(
    (p) => p.isActive && p.stock <= 0
  ).length;

  const expiring30Count = batches.filter(
    (b) =>
      b.isActive &&
      b.quantityAvailable > 0 &&
      b.expiryDate > todayStr &&
      b.expiryDate <= in30
  ).length;
  const expiring60Count = batches.filter(
    (b) =>
      b.isActive &&
      b.quantityAvailable > 0 &&
      b.expiryDate > todayStr &&
      b.expiryDate <= in60
  ).length;
  const expiredBatchesCount = batches.filter(
    (b) => b.isActive && b.quantityAvailable > 0 && b.expiryDate <= todayStr
  ).length;

  const pendingPrescriptions = prescriptions.filter(
    (p) => p.status === "PENDING_VERIFICATION"
  ).length;
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  // Financial aggregates (strictly from PAID non-cancelled orders in range)
  const paidOrdersInRange = inRange.filter(
    (o) => o.orderStatus !== "CANCELLED" && o.paymentStatus === "PAID"
  );

  let totalDiscounts = 0;
  let taxCollected = 0;
  let costTrackedRevenue = 0;
  let totalCost = 0;
  let hasCostData = false;

  const productPerf = new Map<
    string,
    {
      productId: string;
      productName: string;
      sku: string;
      unitsSold: number;
      revenue: number;
      costTrackedRev: number;
      cost: number;
      hasCost: boolean;
    }
  >();

  const categoryPerf = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      unitsSold: number;
      revenue: number;
    }
  >();

  for (const o of paidOrdersInRange) {
    totalDiscounts += o.discountTotal;
    taxCollected += o.taxTotal;
    for (const item of o.items || []) {
      const itemRev = item.unitPrice * item.quantity;
      const itemDisc = Math.max(0, (item.mrp - item.unitPrice) * item.quantity);
      if (o.discountTotal === 0 && itemDisc > 0) {
        totalDiscounts += itemDisc;
      }

      const prod = productMap.get(item.productId);
      const effectiveCost =
        item.costPrice ?? (prod ? prod.purchasePrice : null);
      if (effectiveCost !== null && effectiveCost !== undefined) {
        hasCostData = true;
        costTrackedRevenue += itemRev;
        totalCost += effectiveCost * item.quantity;
      }

      const prevP = productPerf.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        sku: item.productSku,
        unitsSold: 0,
        revenue: 0,
        costTrackedRev: 0,
        cost: 0,
        hasCost: false,
      };
      prevP.unitsSold += item.quantity;
      prevP.revenue += itemRev;
      if (effectiveCost !== null && effectiveCost !== undefined) {
        prevP.hasCost = true;
        prevP.costTrackedRev += itemRev;
        prevP.cost += effectiveCost * item.quantity;
      }
      productPerf.set(item.productId, prevP);

      const catId = prod?.categoryId || "uncategorized";
      const catName =
        (catId !== "uncategorized" ? categoryMap.get(catId)?.name : null) ||
        prod?.categoryName ||
        "Other";
      const prevC = categoryPerf.get(catId) || {
        categoryId: catId,
        categoryName: catName,
        unitsSold: 0,
        revenue: 0,
      };
      prevC.unitsSold += item.quantity;
      prevC.revenue += itemRev;
      categoryPerf.set(catId, prevC);
    }
  }

  // Also compute best-selling products across all non-cancelled orders for business insights
  const insightProdMap = new Map<
    string,
    { productId: string; productName: string; unitsSold: number; revenue: number }
  >();
  const insightCatMap = new Map<
    string,
    { categoryName: string; unitsSold: number; revenue: number }
  >();

  for (const o of orders) {
    if (o.orderStatus === "CANCELLED" || o.orderStatus === "REFUNDED") continue;
    for (const item of o.items || []) {
      const rev = item.unitPrice * item.quantity;
      const pEntry = insightProdMap.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        unitsSold: 0,
        revenue: 0,
      };
      pEntry.unitsSold += item.quantity;
      pEntry.revenue += rev;
      insightProdMap.set(item.productId, pEntry);

      const prod = productMap.get(item.productId);
      const catName = prod?.categoryName || "Other";
      const cEntry = insightCatMap.get(catName) || {
        categoryName: catName,
        unitsSold: 0,
        revenue: 0,
      };
      cEntry.unitsSold += item.quantity;
      cEntry.revenue += rev;
      insightCatMap.set(catName, cEntry);
    }
  }

  // Build time series buckets from actual DB orders
  const bucketize = (
    keyFn: (d: Date) => string,
    sortAsc = true
  ): Array<{ label: string; sales: number; revenue: number; orders: number }> => {
    const map = new Map<
      string,
      { label: string; sales: number; revenue: number; orders: number }
    >();
    for (const o of inRange) {
      const d = new Date(o.createdAt);
      const label = keyFn(d);
      const entry = map.get(label) || { label, sales: 0, revenue: 0, orders: 0 };
      entry.orders += 1;
      if (o.orderStatus !== "CANCELLED" && o.orderStatus !== "REFUNDED") {
        entry.sales += o.totalAmount;
      }
      if (o.orderStatus !== "CANCELLED" && o.paymentStatus === "PAID") {
        const refunds = (o.refunds || []).reduce((s, r) => s + r.amount, 0);
        entry.revenue += Math.max(0, o.totalAmount - refunds);
      }
      map.set(label, entry);
    }
    const arr = Array.from(map.values());
    if (sortAsc) arr.sort((a, b) => a.label.localeCompare(b.label));
    return arr;
  };

  const daily = bucketize((d) => d.toISOString().slice(0, 10));
  const weekly = bucketize((d) => getISOWeekLabel(d));
  const monthly = bucketize((d) => d.toISOString().slice(0, 7));
  const yearly = bucketize((d) => String(d.getFullYear()));

  const revenueByProduct = Array.from(productPerf.values())
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      sku: p.sku,
      unitsSold: p.unitsSold,
      revenue: Number(p.revenue.toFixed(2)),
      profit: p.hasCost ? Number((p.costTrackedRev - p.cost).toFixed(2)) : null,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const revenueByCategory = Array.from(categoryPerf.values())
    .map((c) => ({ ...c, revenue: Number(c.revenue.toFixed(2)) }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    kpis: {
      totalSales: Number(currentSales.toFixed(2)),
      salesChangePct: pctChange(currentSales, prevSales),
      totalOrders: inRange.length,
      ordersChangePct: pctChange(inRange.length, inPrev.length),
      totalRevenue: Number(currentRev.net.toFixed(2)),
      revenueChangePct: pctChange(currentRev.net, prevRev.net),
      pendingOrders,
      completedOrders,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
      expiring30Count,
      expiring60Count,
      expiredBatchesCount,
      totalCustomers: customers.length,
      pendingPrescriptions,
      unreadNotifications,
    },
    financials: {
      grossSales: Number(currentRev.gross.toFixed(2)),
      netSales: Number(currentRev.net.toFixed(2)),
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      totalRefunds: Number(currentRev.refunds.toFixed(2)),
      taxCollected: Number(taxCollected.toFixed(2)),
      totalOrders: inRange.length,
      paidOrders: paidOrdersInRange.length,
      averageOrderValue:
        paidOrdersInRange.length > 0
          ? Number((currentRev.net / paidOrdersInRange.length).toFixed(2))
          : 0,
      costTrackedRevenue: Number(costTrackedRevenue.toFixed(2)),
      totalCost: Number(totalCost.toFixed(2)),
      grossProfit: hasCostData
        ? Number((costTrackedRevenue - totalCost).toFixed(2))
        : null,
    },
    series: { daily, weekly, monthly, yearly },
    revenueByProduct,
    revenueByCategory,
    bestSellingProducts: Array.from(insightProdMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 6),
    popularCategories: Array.from(insightCatMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 6),
  };
}
