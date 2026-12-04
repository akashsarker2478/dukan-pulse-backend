import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import validationRequest from "../../middlewares/validateRequest";
import { staffValidation } from "./staff.validation";
import { staffController } from "./staff.controller";

const router = Router({ mergeParams: true });
router.post(
  "/",
  auth(UserRole.MERCHANT),
  validationRequest(staffValidation.createStaffZodSchema),
  staffController.createStaff,
);

router.get("/", auth(UserRole.MERCHANT), staffController.getAllStaff);

router.get(
  "/:staffId",
  auth(UserRole.MERCHANT),
  staffController.getSingleStaff,
);

router.patch(
  "/:staffId/status",
  auth(UserRole.MERCHANT),
  validationRequest(staffValidation.updateStaffStatusZodSchema),
  staffController.updateStaffStatus,
);

router.patch(
  "/:staffId",
  auth(UserRole.MERCHANT),
  validationRequest(staffValidation.updateStaffZodSchema),
  staffController.updateStaff,
);

export const staffRoutes = router;
