import { OrderStatus, UserRole } from "../../../../generated/prisma/enums";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { IAuthUser } from "../category/category.interface";
import { DAY_MS, startOfBdDay, toBdDateString } from "./dashboard.utils";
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
        createdAt: { gte: todayStart },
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
};

export const dashboardService = {
  getDashboardFromDB,
};
