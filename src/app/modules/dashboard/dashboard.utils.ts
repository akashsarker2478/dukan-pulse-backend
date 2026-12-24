import { round2 } from "../../utils/order.utils";

export const DAY_MS = 24 * 60 * 60 * 1000;
const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

export const toBdDateString = (date: Date) =>
  new Date(date.getTime() + BD_OFFSET_MS).toISOString().slice(0, 10);

export const startOfBdDay = (dateString: string) =>
  new Date(`${dateString}T00:00:00.000+06:00`);

type orderForSummary = {
  totalAmount: unknown;
  discount: unknown;
  orderItems: {
    quantity: number;
    unitBuyPrice: unknown;
    unitSellPrice: unknown;
  }[];
};

export const summarize = (orders: orderForSummary[]) => {
  let sales = 0;
  let profit = 0;
  for (const order of orders) {
    sales += Number(order.totalAmount);
    profit -= Number(order.discount);

    for (const item of order.orderItems) {
      profit +=
        (Number(item.unitSellPrice) - Number(item.unitBuyPrice)) *
        item.quantity;
    }
  }
  return {
    sales: round2(sales),
    orders: orders.length,
    profit: round2(profit),
  };
};
