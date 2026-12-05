import { randomBytes } from "crypto";

export const round2 = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;

export const generateInvoiceNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `INV-${date}-${randomBytes(3).toString("hex").toUpperCase()}`;
};

export const hideBuyPriceInItems = <T extends { unitBuyPrice: unknown }>(
  items: T[],
) =>
  items.map((item) => {
    const { unitBuyPrice, ...rest } = item;
    return rest;
  });
