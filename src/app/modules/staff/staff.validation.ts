import z from "zod";

const createStaffZodSchema = z.object({
  body: z.object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, { error: "Name must be at least 2 characters" })
      .max(50, { error: "Name cannot exceed 50 characters" }),

    email: z.email({ error: "A valid email is required" }).trim().toLowerCase(),

    password: z
      .string({ error: "Password is required" })
      .min(6, { error: "Password must be at least 6 characters" }),

    phone: z
      .string({ error: "Phone number is required" })
      .regex(/^\d{11}$/, { error: "Phone number must be exactly 11 digits" }),
  }),
});

const updateStaffZodSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, { error: "Name must be at least 2 characters" })
        .max(50, { error: "Name cannot exceed 50 characters" })
        .optional(),

      email: z.email({ error: "A valid email is required" }).optional(),

      phone: z
        .string()
        .regex(/^\d{11}$/, { error: "Phone number must be exactly 11 digits" })
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field (name, email, or phone) is required",
    }),
});

const updateStaffStatusZodSchema = z.object({
  body: z.object({
    status: z.enum(["ACTIVE", "BLOCKED"], {
      error: "Status must be ACTIVE or BLOCKED",
    }),
  }),
});

export const staffValidation = {
  createStaffZodSchema,
  updateStaffZodSchema,
  updateStaffStatusZodSchema,
};
