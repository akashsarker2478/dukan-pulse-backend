import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import validationRequest from "../../middlewares/validateRequest";
import { staffValidation } from "./staff.validation";
import { staffController } from "./staff.controller";

const router = Router({mergeParams: true});
router.post(
    "/",
    auth(UserRole.MERCHANT),
    validationRequest(staffValidation.createStaffZodSchema),
    staffController.createStaff
)

export const staffRoutes = router;