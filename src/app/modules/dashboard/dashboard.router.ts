import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import { dashboardController } from "./dashboard.controller";

const router = Router({ mergeParams: true });

router.get(
  "/",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  dashboardController.getDashboard,
);

export const dashboardRoutes = router;