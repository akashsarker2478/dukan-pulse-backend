import z from "zod";

const orderItemSchema = z.object({
  productId: z
  .string({ error: "Product ID is required" })
  .min(1,{error: "Product ID cannot be empty"}),

  quantity: z
    .number({ error: "Quantity is required" })
    .int({ error: "Quantity must be a whole number" })
    .min(1, { error: "Quantity must be at least 1" }),
});

const createOrderZodSchema = z.object({
  body: z.object({
    items: z
      .array(orderItemSchema, { error: "Order items are required" })
      .min(1, { error: "At least one item is required to create an order" }),

    discount: z
      .number()
      .min(0, { error: "Discount cannot be negative" })
      .optional(),

    vatAmount: z
      .number()
      .min(0, { error: "VAT amount cannot be negative" })
      .optional(),

    paidAmount: z
      .number()
      .min(0, { error: "Paid amount cannot be negative" })
      .optional(),

    dueDate: z.string().optional(),

    paymentMethod: z
      .enum(["CASH", "CARD", "MOBILE_BANKING", "DUE"], {
        error: "Invalid payment method",
      })
      .optional(),

    customerName: z
      .string()
      .trim()
      .max(100, { error: "Customer name cannot exceed 100 characters" })
      .optional(),

    customerPhone: z
      .string()
      .regex(/^\d{11}$/, { error: "Customer phone must be exactly 11 digits" })
      .optional(),
  }),
});

export const orderValidation = {
  createOrderZodSchema,
};
