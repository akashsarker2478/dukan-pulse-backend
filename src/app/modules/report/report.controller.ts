import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../../shared/catchAsync";
import { sendResponse } from "../../../shared/sendResponse";
import { IAuthUser } from "../category/category.interface";
import { IReportQuery } from "./report.interface";
import { reportService } from "./report.service";

const getMonthlyReport = catchAsync(async (req: Request, res: Response) => {
  const result = await reportService.getMonthlyReportFromDB(
    req.params.storeId as string,
    req.query as IReportQuery,
    req.user as IAuthUser,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Monthly report retrieved successfully",
    data: result,
  });
});

const getYearlyReport = catchAsync(async (req: Request, res: Response) => {
  const result = await reportService.getYearlyReportFromDB(
    req.params.storeId as string,
    req.query as IReportQuery,
    req.user as IAuthUser,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Yearly report retrieved successfully",
    data: result,
  });
});

export const reportController = { getMonthlyReport, getYearlyReport };