import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../../shared/catchAsync";
import { sendResponse } from "../../../shared/sendResponse";
import { IAuthUser } from "../category/category.interface";
import { staffService } from "./staff.service";

const createStaff = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const payload = req.body;
  const user = req.user as IAuthUser;

  const result = await staffService.createStaffIntoDB(storeId, payload, user);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Staff created successfully!",
    data: result,
  });
});

const getAllStaff = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const user = req.user as IAuthUser;

  const result = await staffService.getAllStaffFromDB(storeId, user);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Staff list retrieved successfully!",
    data: result,
  });
});

const getSingleStaff = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const staffId = req.params.staffId as string;
  const user = req.user as IAuthUser;

  const result = await staffService.getSingleStaffFromDB(
    storeId,
    staffId,
    user,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Staff retrieved successfully!",
    data: result,
  });
});

const updateStaffStatus = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const staffId = req.params.staffId as string;
  const payload = req.body;
  const user = req.user as IAuthUser;

  const result = await staffService.updateStaffStatusIntoDB(
    storeId,
    staffId,
    payload,
    user,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Staff status updated successfully!",
    data: result,
  });
});

const updateStaff = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const staffId = req.params.staffId as string;
  const payload = req.body;
  const user = req.user as IAuthUser;

  const result = await staffService.updateStaffIntoDB(
    storeId,
    staffId,
    payload,
    user,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Staff updated successfully!",
    data: result,
  });
});

export const staffController = {
  createStaff,
  getAllStaff,
  getSingleStaff,
  updateStaffStatus,
  updateStaff
};