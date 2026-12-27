import { Request, Response } from "express";
import { catchAsync } from "../../../shared/catchAsync";
import { dashboardService } from "./dashboard.service";
import { IAuthUser } from "../category/category.interface";
import { sendResponse } from "../../../shared/sendResponse";
import httpStatus from "http-status";

const getDashboard = catchAsync(async (req: Request, res: Response) => {
  const result = await dashboardService.getDashboardFromDB(
    req.params.storeId as string,
    req.user as IAuthUser,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Dashboard retrieved successfully",
    data: result,
  });
});

export const dashboardController = { getDashboard };