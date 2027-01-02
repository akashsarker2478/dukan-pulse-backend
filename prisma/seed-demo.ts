import "dotenv/config";
import bcrypt from "bcryptjs";

import {
  NotificationType,
  PaymentMethod,
  StoreStatus,
  StoreType,
  UserRole,
  UserStatus,
} from "../generated/prisma/enums";

import { prisma } from "../src/lib/prisma";
import { generateInvoiceNumber, round2 } from "../src/app/utils/order.utils";
import { DAY_MS, startOfBdDay, toBdDateString } from "../src/app/modules/dashboard/dashboard.utils";

// ---------- demo অ্যাকাউন্ট ----------
const DEMO_PASSWORD = "Demo@1234";
const DEMO = {
  admin: "demo.admin@dokanpulse.com",
  merchant: "demo.merchant@dokanpulse.com",
  staff: "demo.staff@dokanpulse.com",
};

// ---------- গ্রাহক (বকেয়ার জন্য) ----------
const karim = { name: "Karim Mia", phone: "01711000011" };
const salma = { name: "Salma Begum", phone: "01711000012" };
const rafiq = { name: "Rafiq Ahmed", phone: "01711000013" };
const nasrin = { name: "Nasrin Akter", phone: "01711000014" };

// ---------- পণ্যের তালিকা ----------
type ProductSeed = {
  name: string;
  sku: string;
  buy: number;
  sell: number;
  stock: number; // এখনকার stock (বিক্রির ইতিহাস থেকে হিসাব করা নয়, সরাসরি বসানো)
  threshold: number;
  category: string;
};

const catalogA: ProductSeed[] = [
  { name: "Coca Cola 500ml", sku: "BEV-COKE-500", buy: 30, sell: 35, stock: 48, threshold: 10, category: "Beverages" },
  { name: "Pran Mango Juice 250ml", sku: "BEV-MANGO-250", buy: 18, sell: 22, stock: 6, threshold: 10, category: "Beverages" },
  { name: "Mineral Water 1L", sku: "BEV-WATER-1L", buy: 14, sell: 18, stock: 0, threshold: 12, category: "Beverages" },
  { name: "Lays Classic 50g", sku: "SNK-LAYS-50", buy: 22, sell: 30, stock: 35, threshold: 10, category: "Snacks" },
  { name: "Chocolate Biscuit", sku: "SNK-CHOCO-BIS", buy: 12, sell: 15, stock: 60, threshold: 15, category: "Snacks" },
  { name: "Instant Noodles", sku: "SNK-NOODLE", buy: 20, sell: 25, stock: 4, threshold: 10, category: "Snacks" },
  { name: "Miniket Rice 5kg", sku: "GRC-RICE-5KG", buy: 420, sell: 470, stock: 22, threshold: 5, category: "Groceries" },
  { name: "Soybean Oil 1L", sku: "GRC-OIL-1L", buy: 165, sell: 180, stock: 3, threshold: 8, category: "Groceries" },
  { name: "Sugar 1kg", sku: "GRC-SUGAR-1KG", buy: 118, sell: 128, stock: 40, threshold: 10, category: "Groceries" },
  { name: "Red Lentil 1kg", sku: "GRC-LENTIL-1KG", buy: 115, sell: 130, stock: 18, threshold: 8, category: "Groceries" },
  { name: "Soap Bar", sku: "PC-SOAP", buy: 35, sell: 42, stock: 50, threshold: 10, category: "Personal Care" },
  { name: "Toothpaste 100g", sku: "PC-PASTE-100", buy: 70, sell: 85, stock: 14, threshold: 6, category: "Personal Care" },
];

const catalogB: ProductSeed[] = [
  { name: "USB Cable 1m", sku: "EL-USB-1M", buy: 120, sell: 180, stock: 25, threshold: 5, category: "Accessories" },
  { name: "Phone Charger", sku: "EL-CHARGER", buy: 350, sell: 480, stock: 9, threshold: 5, category: "Accessories" },
  { name: "Earphones", sku: "EL-EARPHONE", buy: 180, sell: 260, stock: 4, threshold: 5, category: "Accessories" },
];

// ---------- বিক্রির তালিকা ----------
type Sale = {
  daysAgo: number; // কত দিন আগে (০ = আজ)
  hour: number; // বাংলাদেশ সময়ে ঘণ্টা
  by: "merchant" | "staff";
  items: [number, number][]; // [পণ্যের ক্রম, পরিমাণ]
  discount?: number;
  paid?: number; // না দিলে পুরোটা
  method?: PaymentMethod;
  customer?: { name: string; phone: string };
  dueInDays?: number; // বাকি থাকলে কত দিন পরে শোধ (ঋণাত্মক = পেরিয়ে গেছে)
  collected?: number; // পরে আদায় হওয়া টাকা
};

const salesA: Sale[] = [
  // ---------- নভেম্বরের বিক্রি ----------
  { daysAgo: 52, hour: 17, by: "staff", items: [[10, 3], [4, 2]] },
  { daysAgo: 45, hour: 12, by: "staff", items: [[7, 1], [8, 3]] },
  { daysAgo: 38, hour: 15, by: "merchant", items: [[6, 2], [9, 1]] },
  { daysAgo: 33, hour: 11, by: "staff", items: [[0, 4], [3, 2]] },

  // ---------- ডিসেম্বরের বিক্রি ----------
  { daysAgo: 30, hour: 10, by: "staff", items: [[0, 3], [4, 2]] },
  { daysAgo: 27, hour: 16, by: "merchant", items: [[6, 2], [8, 2]], discount: 15 },
  { daysAgo: 22, hour: 12, by: "staff", items: [[1, 3], [3, 2], [5, 4]] },
  { daysAgo: 18, hour: 18, by: "staff", items: [[10, 2], [11, 2]], method: PaymentMethod.MOBILE_BANKING },
  { daysAgo: 14, hour: 11, by: "merchant", items: [[9, 2], [7, 1]] },
  { daysAgo: 11, hour: 14, by: "staff", items: [[0, 2], [2, 3], [4, 3]] },

  // ---------- গত ১০ দিন (আগের মতোই) ----------
  { daysAgo: 9, hour: 10, by: "staff", items: [[0, 3], [3, 2]] },
  { daysAgo: 9, hour: 15, by: "merchant", items: [[6, 1], [8, 2], [7, 1]] },
  { daysAgo: 8, hour: 11, by: "staff", items: [[1, 4], [4, 3]] },
  { daysAgo: 8, hour: 18, by: "staff", items: [[10, 2], [11, 1]], method: PaymentMethod.MOBILE_BANKING },
  { daysAgo: 7, hour: 10, by: "merchant", items: [[6, 2], [9, 2]], discount: 20 },
  { daysAgo: 7, hour: 17, by: "staff", items: [[0, 2], [5, 5]] },
  { daysAgo: 6, hour: 12, by: "staff", items: [[7, 2], [8, 3]], method: PaymentMethod.CARD },
  { daysAgo: 6, hour: 19, by: "staff", items: [[3, 4], [4, 4], [0, 2]] },
  { daysAgo: 5, hour: 9, by: "merchant", items: [[6, 1], [10, 3]] },
  { daysAgo: 5, hour: 14, by: "staff", items: [[2, 5], [1, 3]] },
  // পেরিয়ে যাওয়া বকেয়া, পরে কিছু আদায় হয়েছে
  { daysAgo: 5, hour: 16, by: "staff", items: [[6, 2], [7, 1], [8, 2]], paid: 600, customer: karim, dueInDays: -1, collected: 150 },
  { daysAgo: 4, hour: 11, by: "staff", items: [[0, 4], [5, 3]] },
  { daysAgo: 4, hour: 20, by: "staff", items: [[11, 2], [10, 2]] },
  { daysAgo: 3, hour: 10, by: "merchant", items: [[9, 3], [8, 2]] },
  { daysAgo: 3, hour: 15, by: "staff", items: [[3, 3], [4, 2], [1, 2]] },
  // পুরোটা বাকি, কাল শোধের কথা
  { daysAgo: 3, hour: 18, by: "staff", items: [[6, 3]], method: PaymentMethod.DUE, customer: salma, dueInDays: 1 },
  { daysAgo: 2, hour: 12, by: "staff", items: [[0, 5], [2, 3]] },
  { daysAgo: 2, hour: 17, by: "staff", items: [[7, 2], [8, 2], [9, 1]], discount: 10 },
  // আংশিক বাকি, ২ দিন পরে শোধের কথা
  { daysAgo: 2, hour: 19, by: "merchant", items: [[6, 2], [10, 4], [11, 2]], paid: 500, customer: rafiq, dueInDays: 2 },
  { daysAgo: 1, hour: 11, by: "staff", items: [[4, 5], [3, 3]] },
  { daysAgo: 1, hour: 18, by: "staff", items: [[1, 3], [0, 2]], method: PaymentMethod.MOBILE_BANKING },
  { daysAgo: 0, hour: 9, by: "staff", items: [[0, 2], [3, 1]] },
  { daysAgo: 0, hour: 10, by: "staff", items: [[6, 1], [8, 1]] },
  { daysAgo: 0, hour: 11, by: "merchant", items: [[10, 3], [11, 1], [4, 2]], discount: 5 },
  // আজকের বাকি, ৩ দিন পরে শোধের কথা
  { daysAgo: 0, hour: 11, by: "staff", items: [[7, 2]], method: PaymentMethod.DUE, customer: nasrin, dueInDays: 3 },
];

const salesB: Sale[] = [
  { daysAgo: 6, hour: 12, by: "merchant", items: [[0, 2]] },
  { daysAgo: 4, hour: 15, by: "merchant", items: [[1, 1], [2, 1]] },
  { daysAgo: 2, hour: 13, by: "merchant", items: [[0, 1], [1, 1]] },
  { daysAgo: 0, hour: 10, by: "merchant", items: [[2, 2]] },
];

// ---------- আগের demo data মোছা ----------
const wipeDemoData = async () => {
  const merchant = await prisma.user.findUnique({
    where: { email: DEMO.merchant },
    include: { ownedStores: { select: { id: true } } },
  });

  const storeIds = merchant?.ownedStores.map((s) => s.id) ?? [];

  if (storeIds.length > 0) {
    await prisma.payment.deleteMany({ where: { order: { storeId: { in: storeIds } } } });
    await prisma.orderItem.deleteMany({ where: { order: { storeId: { in: storeIds } } } });
    await prisma.order.deleteMany({ where: { storeId: { in: storeIds } } });
    await prisma.product.deleteMany({ where: { storeId: { in: storeIds } } });
    await prisma.category.deleteMany({ where: { storeId: { in: storeIds } } });
    await prisma.user.deleteMany({ where: { storeId: { in: storeIds } } }); // এই দোকানগুলোর staff
    await prisma.store.deleteMany({ where: { id: { in: storeIds } } });
  }

  await prisma.user.deleteMany({
    where: { email: { in: [DEMO.admin, DEMO.merchant, DEMO.staff] } },
  });
};

// ---------- category আর পণ্য বানানো ----------
const createCatalog = async (storeId: string, items: ProductSeed[]) => {
  const categoryIds = new Map<string, string>();

  for (const name of new Set(items.map((i) => i.category))) {
    const category = await prisma.category.create({ data: { name, storeId } });
    categoryIds.set(name, category.id);
  }

  const products = [];
  for (const item of items) {
    products.push(
      await prisma.product.create({
        data: {
          name: item.name,
          sku: item.sku,
          buyPrice: item.buy,
          sellPrice: item.sell,
          stock: item.stock,
          lowStockThreshold: item.threshold,
          storeId,
          categoryId: categoryIds.get(item.category)!,
        },
      }),
    );
  }

  return products;
};

// ---------- একটা বিক্রি বানানো (createOrder-এর হিসাবের মতোই) ----------
type SaleContext = {
  storeId: string;
  vatRate: number;
  products: { id: string; buyPrice: unknown; sellPrice: unknown }[];
  merchantId: string;
  staffId?: string;
};

const placeSale = async (ctx: SaleContext, sale: Sale) => {
  const sellerId =
    sale.by === "staff" && ctx.staffId ? ctx.staffId : ctx.merchantId;

  const lines = sale.items.map(([index, quantity]) => {
    const product = ctx.products[index]!;
    return {
      productId: product.id,
      quantity,
      unitBuy: Number(product.buyPrice),
      unitSell: Number(product.sellPrice),
    };
  });

  // টাকার হিসাব
  const subTotal = round2(lines.reduce((s, l) => s + l.unitSell * l.quantity, 0));
  const discount = round2(sale.discount ?? 0);
  const afterDiscount = round2(subTotal - discount);
  const vatAmount = round2((afterDiscount * ctx.vatRate) / 100);
  const totalAmount = round2(afterDiscount + vatAmount);

  const method = sale.method ?? PaymentMethod.CASH;
  const paid =
    method === PaymentMethod.DUE
      ? 0
      : round2(Math.min(sale.paid ?? totalAmount, totalAmount));
  const dueAmount = round2(totalAmount - paid);
  const collected = round2(sale.collected ?? 0);

  // বাংলাদেশ সময়ে সেই দিনের নির্দিষ্ট ঘণ্টা (ভবিষ্যতে গেলে এখনকার একটু আগে)
  const dayStart = startOfBdDay(
    toBdDateString(new Date(Date.now() - sale.daysAgo * DAY_MS)),
  );
  const createdAt = new Date(
    Math.min(dayStart.getTime() + sale.hour * 60 * 60 * 1000, Date.now() - 60 * 1000),
  );

  const order = await prisma.order.create({
    data: {
      invoiceNumber: generateInvoiceNumber(),
      subTotal,
      discount,
      vatAmount,
      totalAmount,
      paidAmount: round2(paid + collected),
      dueAmount: round2(dueAmount - collected),
      dueDate:
        dueAmount > 0
          ? new Date(Date.now() + (sale.dueInDays ?? 3) * DAY_MS)
          : null,
      paymentMethod: method,
      customerName: sale.customer?.name,
      customerPhone: sale.customer?.phone,
      storeId: ctx.storeId,
      createdById: sellerId,
      createdAt,
      orderItems: {
        create: lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          unitBuyPrice: l.unitBuy,
          unitSellPrice: l.unitSell,
          totalPrice: round2(l.unitSell * l.quantity),
        })),
      },
    },
  });

  // প্রথম রসিদ
  if (paid > 0) {
    await prisma.payment.create({
      data: {
        orderId: order.id,
        amount: paid,
        method,
        createdById: sellerId,
        createdAt,
      },
    });
  }

  // পরে বকেয়া আদায়ের রসিদ
  if (collected > 0) {
    await prisma.payment.create({
      data: {
        orderId: order.id,
        amount: collected,
        method: PaymentMethod.CASH,
        createdById: ctx.merchantId,
        createdAt: new Date(
          Math.min(createdAt.getTime() + 2 * DAY_MS, Date.now() - 30 * 1000),
        ),
      },
    });
  }
};

// ---------- মূল কাজ ----------
async function main() {
  console.log("Cleaning old demo data...");
  await wipeDemoData();

  const password = await bcrypt.hash(DEMO_PASSWORD, 10);

  // অ্যাকাউন্ট
  const admin = await prisma.user.create({
    data: {
      name: "Demo Admin",
      email: DEMO.admin,
      password,
      phone: "01700000001",
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  const merchant = await prisma.user.create({
    data: {
      name: "Abdur Rahim",
      email: DEMO.merchant,
      password,
      phone: "01700000002",
      role: UserRole.MERCHANT,
      status: UserStatus.ACTIVE,
    },
  });

  // দোকান: A (পুরো data), B (ছোট), C (অনুমোদনের অপেক্ষায়)
  const storeA = await prisma.store.create({
    data: {
      name: "Rahim General Store",
      address: "Station Road, Mymensingh",
      phone: "01700000010",
      businessType: StoreType.GROCERY,
      vatRate: 5,
      status: StoreStatus.ACTIVE,
      ownerId: merchant.id,
    },
  });

  const storeB = await prisma.store.create({
    data: {
      name: "Rahim Electronics",
      address: "Town Hall Road, Mymensingh",
      phone: "01700000011",
      businessType: StoreType.ELECTRONICS,
      vatRate: 0,
      status: StoreStatus.ACTIVE,
      ownerId: merchant.id,
    },
  });

  const storeC = await prisma.store.create({
    data: {
      name: "Rahim Pharmacy",
      address: "Charpara, Mymensingh",
      phone: "01700000012",
      businessType: StoreType.PHARMACY,
      vatRate: 0,
      status: StoreStatus.PENDING,
      ownerId: merchant.id,
    },
  });

  const staff = await prisma.user.create({
    data: {
      name: "Abul Hossain",
      email: DEMO.staff,
      password,
      phone: "01700000003",
      role: UserRole.STAFF,
      status: UserStatus.ACTIVE,
      storeId: storeA.id,
    },
  });

  // পণ্য
  const productsA = await createCatalog(storeA.id, catalogA);
  const productsB = await createCatalog(storeB.id, catalogB);

  // বিক্রি
  for (const sale of salesA) {
    await placeSale(
      { storeId: storeA.id, vatRate: 5, products: productsA, merchantId: merchant.id, staffId: staff.id },
      sale,
    );
  }

  for (const sale of salesB) {
    await placeSale(
      { storeId: storeB.id, vatRate: 0, products: productsB, merchantId: merchant.id },
      sale,
    );
  }

  // notification
  await prisma.notification.createMany({
    data: [
      {
        userId: admin.id,
        storeId: storeC.id,
        type: NotificationType.STORE_REQUEST,
        title: "New store request",
        message: `${merchant.name} requested a new store "${storeC.name}"`,
      },
      {
        userId: merchant.id,
        storeId: storeA.id,
        type: NotificationType.APPROVAL_UPDATE,
        title: "Your store is approved",
        message: `"${storeA.name}" is now active.`,
        isRead: true,
      },
      {
        userId: merchant.id,
        storeId: storeA.id,
        type: NotificationType.LOW_STOCK,
        title: "Low stock",
        message: "Pran Mango Juice 250ml is running low (6 left)",
      },
      {
        userId: merchant.id,
        storeId: storeA.id,
        type: NotificationType.LOW_STOCK,
        title: "Low stock",
        message: "Soybean Oil 1L is running low (3 left)",
      },
      {
        userId: staff.id,
        storeId: storeA.id,
        type: NotificationType.LOW_STOCK,
        title: "Low stock",
        message: "Instant Noodles is running low (4 left)",
      },
    ],
  });

  console.log("✅ Demo data is ready");
  console.log(`   Admin:    ${DEMO.admin}`);
  console.log(`   Merchant: ${DEMO.merchant}`);
  console.log(`   Staff:    ${DEMO.staff}`);
  console.log(`   Password: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error("❌ Demo seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });