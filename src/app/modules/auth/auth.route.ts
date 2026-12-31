import { Router } from "express";
import validationRequest from "../../middlewares/validateRequest";
import { authValidation } from "./auth.validation";
import { authController } from "./auth.controller";
import { auth } from "../../middlewares/auth";

const router = Router();
router.post(
  "/register-merchant",
  validationRequest(authValidation.registerZodSchema),
  authController.registerMerchant,
);

router.post(
  "/login",
  validationRequest(authValidation.loginZodSchema),
  authController.loginMerchant,
);

router.get("/me", auth(), authController.getMe);

router.post("/logout", authController.logOut);

router.post("/refresh-token", authController.refreshToken);

router.get("/registration-status/:id", authController.getRegistrationStatus);

export const authRouter = router;
