import { randomBytes } from "crypto";
import httpStatus from "http-status";
import ApiError from "../../shared/apiError";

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

export const parseDay = (value: string | undefined, endOfDay: boolean) => {
  if (!value) {
    return undefined;
  }
  //false->day start,true->day end
  const time = endOfDay ? "23:59:59.999" : "00:00:00.000";
  const date = new Date(`${value}T${time}+06:00`);

  if (isNaN(date.getDate())) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid date. Use YYYY-MM-DD");
  }
  return date;
};
