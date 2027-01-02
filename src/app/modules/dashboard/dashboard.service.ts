import { OrderStatus, UserRole } from "../../../../generated/prisma/enums";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { IAuthUser } from "../category/category.interface";
import {
  DAY_MS,
  startOfBdDay,
  summarize,
  toBdDateString,
} from "./dashboard.utils";
import { prisma } from "../../../lib/prisma";

const getDashboardFromDB = async (storeId: string, user: IAuthUser) => {
  await checkStoreAccess(storeId, user);
  const isStaff = user.role === UserRole.STAFF;

  const todayString = toBdDateString(new Date());
  const todayStart = startOfBdDay(todayString);
  const monthStart = startOfBdDay(`${todayString.slice(0, 7)}-01`);
  const sevenDaysAgo = new Date(todayStart.getTime() - 6 * DAY_MS);
  const since = monthStart < sevenDaysAgo ? monthStart : sevenDaysAgo;
  const twoDaysLater = new Date(Date.now() + 2 * DAY_MS);
  const orderWhere = isStaff
    ? {
        storeId,
        status: OrderStatus.COMPLETED,
        createdById: user.id,
        createdAt: { gte: monthStart },
      }
    : {
        storeId,
        status: OrderStatus.COMPLETED,
        createdAt: { gte: since },
      };
  const dueWhere = { storeId, dueAmount: { gt: 0 } };
  const lowStockWhere = {
    storeId,
    isActive: true,
    stock: { lte: prisma.product.fields.lowStockThreshold },
  };

  const [
    orders,
    dueAll,
    dueSoon,
    lowStockCount,
    outOfStockCount,
    lowStockItems,
  ] = await Promise.all([
    prisma.order.findMany({
      where: orderWhere,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        customerName: true,
        totalAmount: true,
        dueAmount: true,
        discount: true,
        createdAt: true,
        orderItems: {
          select: { quantity: true, unitBuyPrice: true, unitSellPrice: true },
        },
      },
    }),
    prisma.order.aggregate({
      where: dueWhere,
      _sum: { dueAmount: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { ...dueWhere, dueDate: { lte: twoDaysLater } },
      _sum: { dueAmount: true },
      _count: true,
    }),
    prisma.product.count({ where: lowStockWhere }),
    prisma.product.count({
      where: { storeId, isActive: true, stock: { lte: 0 } },
    }),
    prisma.product.findMany({
      where: lowStockWhere,
      orderBy: { stock: "asc" },
      take: 5,
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        lowStockThreshold: true,
      },
    }),
  ]);

  const dues = {
    totalAmount: Number(dueAll._sum.dueAmount ?? 0),
    totalOrders: Number(dueAll._count),
    soonAmount: Number(dueSoon._sum.dueAmount ?? 0),
    soonOrders: Number(dueSoon._count),
  };

  const lowStock = {
    count: lowStockCount,
    outOfStockCount,
    items: lowStockItems,
  };

  // staff
  if (isStaff) {
    const todayOrders = orders.filter((order) => order.createdAt >= todayStart);

    const today = summarize(todayOrders);
    const month = summarize(orders);

    return {
      today: {
        sales: today.sales,
        orders: today.orders,
      },
      month: {
        sales: month.sales,
        orders: month.orders,
      },
      myOrders: orders.slice(0, 10).map((o) => ({
        id: o.id,
        invoiceNumber: o.invoiceNumber,
        customerName: o.customerName,
        totalAmount: o.totalAmount,
        dueAmount: o.dueAmount,
        createdAt: o.createdAt,
      })),
      dues,
      lowStock,
    };
  }

  //merchant
  const today = summarize(orders.filter((o) => o.createdAt >= todayStart));
  const month = summarize(orders.filter((o) => o.createdAt >= monthStart));
  const days: string[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date(todayStart.getTime() - i * DAY_MS);

    days.push(toBdDateString(date));
  }
  const last7Days = days.map((day) => {
    const dayOrders = orders.filter((order) => {
      return toBdDateString(order.createdAt) === day;
    });

    const summary = summarize(dayOrders);

    return {
      date: day,
      sales: summary.sales,
      profit: summary.profit,
      orders: summary.orders,
    };
  });
  const top = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: {
      order: {
        storeId,
        status: OrderStatus.COMPLETED,
        createdAt: { gte: monthStart },
      },
    },
    _sum: {
      quantity: true,
      totalPrice: true,
    },
    orderBy: {
      _sum: { quantity: "desc" },
    },
    take: 5,
  });
  const topNames = await prisma.product.findMany({
    where: {
      id: { in: top.map((t) => t.productId) },
    },
    select: { id: true, name: true },
  });
  const topProducts = top.map((t) => ({
    productId: t.productId,
    name: topNames.find((p) => p.id === t.productId)?.name ?? "Unknown",
    quantity: t._sum.quantity ?? 0,
    sales: Number(t._sum.totalPrice ?? 0),
  }));
  return { today, month, dues, lowStock, topProducts, last7Days };
};

export const dashboardService = {
  getDashboardFromDB,
};
