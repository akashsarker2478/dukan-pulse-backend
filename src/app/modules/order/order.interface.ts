export interface ICreateOrderItemInput {
  productId: string;
  quantity: number;
}

export interface ICreateOrderPayload {
  items: ICreateOrderItemInput[];
  discount?: number;
  vatAmount?: number;
  paidAmount?: number;
  dueDate?: string;
  paymentMethod?: "CASH" | "CARD" | "MOBILE_BANKING" | "DUE";
  customerName?: string;
  customerPhone?: string;
}
