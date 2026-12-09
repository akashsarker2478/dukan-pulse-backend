import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../../shared/catchAsync";
import { notificationService } from "./notification.service";
import { IAuthUser } from "../category/category.interface";
import { INotificationQuery } from "./notification.interface";
import { sendResponse } from "../../../shared/sendResponse";


const getMyNotifications = catchAsync(async (req: Request, res: Response) => {
  const result = await notificationService.getMyNotificationsFromDB(
    req.user as IAuthUser,
    req.query as INotificationQuery 
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Notifications retrieved successfully",
    data: result,
  });
});

const markAsRead = catchAsync(async (req: Request, res: Response) => {
  await notificationService.markAsReadIntoDB(
    req.params.id as string,
    req.user as IAuthUser,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Notification marked as read",
    data: null,
  });
});

const markAllAsRead = catchAsync(async (req: Request, res: Response) => {
  const result = await notificationService.markAllAsReadIntoDB(
    req.user as IAuthUser,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "All notifications marked as read",
    data: result,
  });
});

export const notificationController = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
};