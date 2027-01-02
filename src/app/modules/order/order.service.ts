import { Prisma } from "../../../../generated/prisma/browser";
import { NotificationType, PaymentMethod, UserRole, UserStatus } from "../../../../generated/prisma/enums";
import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { notifyUsers } from "../../../shared/notify";
import { checkStoreAccess } from "../../../shared/storeAccess";
import {
  generateInvoiceNumber,
  hideBuyPriceInItems,
  parseDay,
  round2,
} from "../../utils/order.utils";
import { IAuthUser } from "../category/category.interface";
import {
  ICollectDuePayload,
  ICreateOrderPayload,
  IGetOrdersQuery,
} from "./order.interface";
import httpStatus from "http-status";

const createOrderIntoDB = async (
  storeId: string,
  payload: ICreateOrderPayload,
  user: IAuthUser,
) => {
  const store = await checkStoreAccess(storeId, user);
  const productIds = payload.items.map((item) => item.productId);
  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      storeId,
      isActive: true,
    },
  });

  if (products.length !== productIds.length) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "One or more products are invalid, inactive or not in this store",
    );
  }

  const lines = payload.items.map((item) => {
    const product = products.find((p) => p.id === item.productId)!;
    if (product.stock < item.quantity) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Insufficient stock for ${product.name}. Available: ${product.stock}`,
      );
    }
    return {
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      unitBuyPrice: Number(product.buyPrice),
      unitSellPrice: Number(product.sellPrice),
      stockBefore: product.stock,
      lowStockThreshold: product.lowStockThreshold
    };
  });

  const subTotal = round2(
    lines.reduce((sum, item) => sum + item.unitSellPrice * item.quantity, 0),
  );
  const discount = round2(payload.discount ?? 0);
  if (discount > subTotal) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Discount cannot be greater than the sub total",
    );
  }
  const afterDiscount = round2(subTotal - discount);
  const vatAmount = round2((afterDiscount * Number(store.vatRate)) / 100);
  const totalAmount = round2(afterDiscount + vatAmount);
  const paymentMethod = payload.paymentMethod ?? PaymentMethod.CASH;

  let paidAmount: number;
  if (paymentMethod === PaymentMethod.DUE) {
    if (payload.paidAmount && payload.paidAmount > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "Paid amount must be 0 for a DUE order",
      );
    }
    paidAmount = 0;
  } else {
    paidAmount = round2(payload.paidAmount ?? totalAmount);
  }
  if (paidAmount > totalAmount) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Paid amount cannot be greater than the total amount",
    );
  }

  const dueAmount = round2(totalAmount - paidAmount);
  if (dueAmount > 0) {
    if (!payload.customerName || !payload.customerPhone || !payload.dueDate) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "Customer name, customer phone and due date are required for a due order",
      );
    }
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    if (new Date(payload.dueDate) < startOfToday) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "Due date cannot be in the past",
      );
    }
  }
  const invoiceNumber = generateInvoiceNumber();
  const order = await prisma.$transaction(async (tx) => {
    for (const line of lines) {
      const result = await tx.product.updateMany({
        where: {
          id: line.productId,
          storeId,
          stock: { gte: line.quantity },
        },
        data: {
          stock: { decrement: line.quantity },
        },
      });
      if (result.count === 0) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          `Insufficient stock for ${line.name}`,
        );
      }
    }
    const created = await tx.order.create({
      data: {
        invoiceNumber,
        subTotal,
        discount,
        vatAmount,
        totalAmount,
        paidAmount,
        dueAmount,
        dueDate: dueAmount > 0 ? payload.dueDate : null,
        paymentMethod,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        storeId,
        createdById: user.id,
        orderItems: {
          create: lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitBuyPrice: l.unitBuyPrice,
            unitSellPrice: l.unitSellPrice,
            totalPrice: round2(l.unitSellPrice * l.quantity),
          })),
        },
      },
      include: {
        orderItems: {
          include: { product: { select: { name: true, sku: true } } },
        },
      },
    });
    if (paidAmount > 0) {
      await tx.payment.create({
        data: {
          orderId: created.id,
          amount: paidAmount,
          method: paymentMethod,
          createdById: user.id,
        },
      });
    }
    return created;
  });
  //notifications
  const crossed = lines.filter(
    (l) =>
      l.stockBefore > l.lowStockThreshold &&
      l.stockBefore - l.quantity <= l.lowStockThreshold,
  );

  if (crossed.length > 0) {
    const staff = await prisma.user.findMany({
      where: {
        storeId,
        role: UserRole.STAFF,
        status: UserStatus.ACTIVE,
      },
      select: { id: true },
    });

    const recipients = [store.ownerId, ...staff.map((s) => s.id)];

    for (const l of crossed) {
      await notifyUsers(recipients, {
        type: NotificationType.LOW_STOCK,
        title: "Low stock",
        message: `${l.name} is running low (${l.stockBefore - l.quantity} left)`,
        storeId,
      });
    }
  }

  if (user.role === UserRole.STAFF) {
    return {
      ...order,
      orderItems: hideBuyPriceInItems(order.orderItems),
    };
  }
  return order;
};

const getAllOrdersFromDB = async (
  storeId: string,
  query: IGetOrdersQuery,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  // পাতা আর সীমা
  const page = Math.max(Math.floor(Number(query.page)) || 1, 1);
  const limit = Math.min(Math.max(Math.floor(Number(query.limit)) || 10, 1), 100);
  const skip = (page - 1) * limit;

  // চিরকুট (শর্তের তালিকা)
  const where: Prisma.OrderWhereInput = { storeId };

  if (query.paymentMethod) {
    where.paymentMethod = query.paymentMethod;
  }

  if (query.status) {
    where.status = query.status;
  }

  // staff শুধু নিজের কাটা বিল দেখবে
if (user.role === UserRole.STAFF) {
  where.createdById = user.id;
}

  if (query.hasDue === "true") {
    where.dueAmount = { gt: 0 };
  }

  const from = parseDay(query.from, false);
  const to = parseDay(query.to, true);
  if (from || to) {
    where.createdAt = { gte: from, lte: to };
  }

  const searchTerm = query.search?.trim();
  if (searchTerm) {
    where.OR = [
      { invoiceNumber: { contains: searchTerm, mode: "insensitive" } },
      { customerName: { contains: searchTerm, mode: "insensitive" } },
      { customerPhone: { contains: searchTerm } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { orderItems: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data: orders,
  };
};
const getSingleOrderFromDB = async (
  storeId: string,
  orderId: string,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const order = await prisma.order.findFirst({
    where: {
      storeId,
      id: orderId,
    },
    include: {
      store: {
        select: {
          name: true,
          address: true,
          phone: true,
          logo: true,
          vatRate: true,
        },
      },
      createdBy: { select: { id: true, name: true } },
      orderItems: {
        include: { product: { select: { name: true, sku: true } } },
      },
      payments: {
        orderBy: { createdAt: "asc" },
        include: { createdBy: { select: { name: true } } },
      },
    },
  });

  if (!order) {
    throw new ApiError(httpStatus.NOT_FOUND, "Order not found in this store");
  }

  if (user.role === UserRole.STAFF) {
    return {
      ...order,
      orderItems: hideBuyPriceInItems(order.orderItems),
    };
  }

  return order;
};

const collectDueIntoDB = async (
  storeId: string,
  orderId: string,
  payload: ICollectDuePayload,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const amount = round2(payload.amount);

  const order = await prisma.order.findFirst({
    where: {
      storeId,
      id: orderId,
    },
  });

  if (!order) {
    throw new ApiError(httpStatus.NOT_FOUND, "Order not found in this store");
  }

  // বাকি আছে কিনা, আর টাকা বাকির বেশি কিনা
  const currentDue = Number(order.dueAmount);

  if (currentDue <= 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, "This order has no due amount");
  }

  if (amount > currentDue) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Amount cannot be greater than the due amount (${currentDue})`,
    );
  }

  await prisma.$transaction(async (tx) => {
    const result = await tx.order.updateMany({
      where: {
        id: orderId,
        storeId,
        dueAmount: { gte: amount },
      },
      data: {
        paidAmount: { increment: amount },
        dueAmount: { decrement: amount },
      },
    });

    if (result.count === 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        "The due amount has changed, please refresh and try again",
      );
    }

    await tx.payment.create({
      data: {
        orderId,
        amount,
        method: payload.paymentMethod,
        createdById: user.id,
      },
    });
  });

  return getSingleOrderFromDB(storeId, orderId, user);
};
export const orderService = {
  createOrderIntoDB,
  getAllOrdersFromDB,
  getSingleOrderFromDB,
  collectDueIntoDB,
};
