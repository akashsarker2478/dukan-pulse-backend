import express, { Application, Request, Response } from "express";
import { authRouter } from "./app/modules/auth/auth.route";
import cors from "cors";
import cookieParser from "cookie-parser";
import config from "./config";
import { notFound } from "./app/middlewares/notFound";
import { globalErrorHandler } from "./app/middlewares/globalErrorHandler";
import { adminRoutes } from "./app/modules/admin/admin.route";
import { storeRoutes } from "./app/modules/store/store.route";
import { categoryRoutes } from "./app/modules/category/category.route";
import { productRoutes } from "./app/modules/product/product.route";
import { staffRoutes } from "./app/modules/staff/staff.route";
import { orderRoutes } from "./app/modules/order/order.route";
import { dueRoutes } from "./app/modules/due/due.route";
import { notificationRoutes } from "./app/modules/notification/notification.route";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { dashboardRoutes } from "./app/modules/dashboard/dashboard.router";
import { reportRoutes } from "./app/modules/report/report.route";

const app: Application = express();
app.use(helmet());

//middleware
app.use(
  cors({
    origin: config.app_url,
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, //15min
  max: 1000, //max 200 request  ata 200
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200, //deploy er somoy ata 20 korte hobe
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
});

app.get("/", (req: Request, res: Response) => {
  res.send("Dukan Pulse API is running");
});

//routes
app.use("/api/v1/auth", authLimiter, authRouter);
app.use("/api/v1/admin", apiLimiter, adminRoutes);
app.use("/api/v1/stores", apiLimiter, storeRoutes);
app.use("/api/v1/stores/:storeId/categories", apiLimiter, categoryRoutes);
app.use("/api/v1/stores/:storeId/products", apiLimiter, productRoutes);
app.use("/api/v1/stores/:storeId/staff", apiLimiter, staffRoutes);
app.use("/api/v1/stores/:storeId/orders", apiLimiter, orderRoutes);
app.use("/api/v1/stores/:storeId/dues", apiLimiter, dueRoutes);
app.use("/api/v1/notifications", apiLimiter, notificationRoutes);
app.use("/api/v1/stores/:storeId/dashboard", apiLimiter, dashboardRoutes);
app.use("/api/v1/stores/:storeId/reports", apiLimiter, reportRoutes);

//not found middleware
app.use(notFound);
//global error handler middleware
app.use(globalErrorHandler);

export default app;
