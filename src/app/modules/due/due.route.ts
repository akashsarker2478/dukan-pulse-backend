import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../../generated/prisma/enums";
import { dueController } from "./due.controller";

const router = Router({mergeParams:true});
router.get("/",
    auth(UserRole.MERCHANT,UserRole.STAFF),
    dueController.getDues
)

export const dueRoutes = router;