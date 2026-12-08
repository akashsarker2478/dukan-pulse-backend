import { Request, Response } from "express";
import { catchAsync } from "../../../shared/catchAsync";
import { IDueQuery } from "./due.interface";
import { IAuthUser } from "../category/category.interface";
import { dueService } from "./due.service";
import { sendResponse } from "../../../shared/sendResponse";
import httpStatus from "http-status";

const getDues = catchAsync(async(req:Request, res:Response)=>{
    const storeId = req.params.storeId as string;
    const query = req.query as IDueQuery;
    const user = req.user as IAuthUser
    const result = await dueService.getDuesFromDB(storeId,query,user);
    sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Dues retrieved successfully",
    data: result,
  });
})

export const dueController = {
    getDues,
}