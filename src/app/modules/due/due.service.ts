import { checkStoreAccess } from "../../../shared/storeAccess";
import { IAuthUser } from "../category/category.interface";
import { IDueQuery } from "./due.interface";
import { prisma } from "../../../lib/prisma";
import { Prisma } from "../../../../generated/prisma/client";

const getDuesFromDB = async (
  storeId: string,
  query: IDueQuery,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);
  const page = Math.max(Math.floor(Number(query.page)) || 1, 1);
  const limit = Math.min(
    Math.max(Math.floor(Number(query.limit)) || 10, 1),
    100,
  );
  const skip = (page - 1) * limit;
  const where: Prisma.OrderWhereInput = {
    storeId,
    dueAmount: { gt: 0 },
  };
  if (query.dueSoon === "true") {
    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() + 2);
    where.dueDate = { lte: limitDate };
  }
  const searchTerm = query.search?.trim();
  if (searchTerm) {
    where.OR = [
      { invoiceNumber: { contains: searchTerm, mode: "insensitive" } },
      { customerName: { contains: searchTerm, mode: "insensitive" } },
      { customerPhone: { contains: searchTerm } },
    ];
  }
  const [dues, total, summary] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { dueDate: "asc" },
      select: {
        id: true,
        invoiceNumber: true,
        customerName: true,
        customerPhone: true,
        totalAmount: true,
        paidAmount: true,
        dueAmount: true,
        dueDate: true,
        createdAt: true,
      },
    }),
    prisma.order.count({ where }),
    prisma.order.aggregate({
      where,
      _sum: {
        dueAmount: true,
      },
    }),
  ]);
  return {
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      totalDueAmount: Number(summary._sum.dueAmount ?? 0),
      totalDueOrders: total,
    },
    data: dues,
  };
};

export const dueService = {
  getDuesFromDB,
};
