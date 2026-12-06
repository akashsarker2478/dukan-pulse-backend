import { Request, Response } from "express";
import { catchAsync } from "../../../shared/catchAsync";
import { IAuthUser } from "../category/category.interface";
import { orderService } from "./order.service";
import { sendResponse } from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { IGetOrdersQuery } from "./order.interface";

const createOrder = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const payload = req.body;
  const user = req.user as IAuthUser;
  const result = await orderService.createOrderIntoDB(storeId, payload, user);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Order created successfully!",
    data: result,
  });
});

const getAllOrders = catchAsync(async (req: Request, res: Response) => {
  const storeId = req.params.storeId as string;
  const query = req.query as IGetOrdersQuery;
  const user = req.user as IAuthUser;
  const result = await orderService.getAllOrderFromDB(storeId, query, user);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Orders retrieved successfully",
    data: result,
  });
});

export const orderController = {
  createOrder,
  getAllOrders,
};
