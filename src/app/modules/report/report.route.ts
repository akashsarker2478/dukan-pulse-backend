import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import { reportController } from "./report.controller";

const router = Router({ mergeParams: true });

router.get(
  "/monthly",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  reportController.getMonthlyReport,
);

router.get(
  "/yearly",
  auth(UserRole.MERCHANT, UserRole.STAFF),
  reportController.getYearlyReport,
);

export const reportRoutes = router;