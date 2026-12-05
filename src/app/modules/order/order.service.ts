import { PaymentMethod, UserRole } from "../../../../generated/prisma/enums";
import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { generateInvoiceNumber, hideBuyPriceInItems, round2 } from "../../utils/order.utils";
import { IAuthUser } from "../category/category.interface";
import { ICreateOrderPayload } from "./order.interface";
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
    const startOfToday = new Date()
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
        createdById:user.id,
        orderItems:{
            create:lines.map((l)=>({
                productId:l.productId,
                quantity:l.quantity,
                unitBuyPrice:l.unitBuyPrice,
                unitSellPrice:l.unitSellPrice,
                totalPrice:round2(l.unitSellPrice * l.quantity)

            }))
        }
      },
      include:{
        orderItems:{
            include:{product:{select:{name:true,sku:true}}}
        }
      }
    });
    if(paidAmount >0){
        await tx.payment.create({
            data:{
                orderId:created.id,
                amount:paidAmount,
                method:paymentMethod,
                createdById:user.id
            }
        })
    }
    return created;
  });

  if(user.role === UserRole.STAFF){
    return{
        ...order,
        orderItems:hideBuyPriceInItems(order.orderItems)
    }
  }
  return order;
};

export const orderService = {
    createOrderIntoDB
}
