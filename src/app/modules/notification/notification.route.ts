import { Router } from "express";
import { notificationController } from "./notification.controller";
import { auth } from "../../middlewares/auth";

const router = Router();

router.get("/", auth(), notificationController.getMyNotifications);
router.patch("/read-all", auth(), notificationController.markAllAsRead);
router.patch("/:id/read", auth(), notificationController.markAsRead);

export const notificationRoutes = router;