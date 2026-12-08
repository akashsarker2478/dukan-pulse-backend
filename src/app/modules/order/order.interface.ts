import { OrderStatus, PaymentMethod } from "../../../../generated/prisma/enums";

export interface ICreateOrderPayload {
  items: {productId: string, quantity: number}[];
  discount?: number;
  paidAmount?: number;
  dueDate?: string;
  paymentMethod?: "CASH" | "CARD" | "MOBILE_BANKING" | "DUE";
  customerName?: string;
  customerPhone?: string;
}

export interface IGetOrdersQuery {
  page?:string;
  limit?:string;
  search?: string;
  paymentMethod?: PaymentMethod;
  status?: OrderStatus;
  hasDue?: string;
  from?: string;
  to?: string;
}

export interface ICollectDuePayload{
  amount:number;
  paymentMethod:PaymentMethod;
}
