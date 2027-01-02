import httpStatus from "http-status";
import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { OrderStatus, UserRole } from "../../../../generated/prisma/enums";
import { IAuthUser } from "../category/category.interface";
import {
  DAY_MS,
  startOfBdDay,
  summarize,
  toBdDateString,
} from "../dashboard/dashboard.utils";
import { IReportQuery } from "./report.interface";

// "2026-12" থেকে বাংলাদেশ সময়ে মাসের শুরু আর পরের মাসের শুরু
const monthRange = (month: string) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid month. Use YYYY-MM");
  }

  const [year, m] = month.split("-").map(Number) as [number, number];
  const next =
    m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;

  return {
    start: startOfBdDay(`${month}-01`),
    end: startOfBdDay(`${next}-01`),
  };
};

// দুই রিপোর্টে একই অর্ডার-আনার কাজ
const findOrders = (
  storeId: string,
  user: IAuthUser,
  start: Date,
  end: Date,
) =>
  prisma.order.findMany({
    where: {
      storeId,
      status: OrderStatus.COMPLETED,
      createdAt: { gte: start, lt: end },
      // staff হলে শুধু নিজের কাটা বিল
      createdById: user.role === UserRole.STAFF ? user.id : undefined,
    },
    select: {
      totalAmount: true,
      discount: true,
      createdAt: true,
      orderItems: {
        select: { quantity: true, unitBuyPrice: true, unitSellPrice: true },
      },
    },
  });

// ---------- একটা মাস ----------
const getMonthlyReportFromDB = async (
  storeId: string,
  query: IReportQuery,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const isStaff = user.role === UserRole.STAFF;
  const month = query.month ?? toBdDateString(new Date()).slice(0, 7);
  const { start, end } = monthRange(month);

  const orders = await findOrders(storeId, user, start, end);

  // মাসের প্রতিটা দিনের তালিকা
  const days: string[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) {
    days.push(toBdDateString(new Date(t)));
  }

  const total = summarize(orders);
  const daily = days.map((day) => ({
    date: day,
    ...summarize(orders.filter((o) => toBdDateString(o.createdAt) === day)),
  }));

  if (isStaff) {
    return {
      month,
      total: { sales: total.sales, orders: total.orders },
      daily: daily.map((d) => ({
        date: d.date,
        sales: d.sales,
        orders: d.orders,
      })),
    };
  }

  return { month, total, daily };
};

// ---------- একটা বছরের ১২ মাস ----------
const getYearlyReportFromDB = async (
  storeId: string,
  query: IReportQuery,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const isStaff = user.role === UserRole.STAFF;
  const year = query.year ?? toBdDateString(new Date()).slice(0, 4);

  if (!/^\d{4}$/.test(year)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid year. Use YYYY");
  }

  const orders = await findOrders(
    storeId,
    user,
    startOfBdDay(`${year}-01-01`),
    startOfBdDay(`${Number(year) + 1}-01-01`),
  );

  const months = Array.from(
    { length: 12 },
    (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`,
  ).map((month) => {
    const result = summarize(
      orders.filter((o) => toBdDateString(o.createdAt).startsWith(month)),
    );

    return isStaff
      ? { month, sales: result.sales, orders: result.orders }
      : { month, ...result };
  });

  return { year, months };
};

export const reportService = {
  getMonthlyReportFromDB,
  getYearlyReportFromDB,
};