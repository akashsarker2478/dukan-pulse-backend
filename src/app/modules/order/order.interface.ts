export interface ICreateOrderPayload {
  items: {productId: string, quantity: number}[];
  discount?: number;
  paidAmount?: number;
  dueDate?: string;
  paymentMethod?: "CASH" | "CARD" | "MOBILE_BANKING" | "DUE";
  customerName?: string;
  customerPhone?: string;
}
