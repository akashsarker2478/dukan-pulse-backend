import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import validationRequest from "../../middlewares/validateRequest";
import { orderValidation } from "./order.validation";
import { orderController } from "./order.controller";

const router = Router({ mergeParams: true });

router.post(
  "/",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  validationRequest(orderValidation.createOrderZodSchema),
  orderController.createOrder,
);

router.get(
  "/",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  orderController.getAllOrders,
);

router.get(
  "/:orderId",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  orderController.getSingleOrder,
);

router.post(
  "/:orderId/payments",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  validationRequest(orderValidation.collectDueZodSchema),
  orderController.collectDue,
);
export const orderRoutes = router;
