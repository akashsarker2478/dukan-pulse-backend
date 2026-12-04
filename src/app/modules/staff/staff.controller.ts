import { Request, Response } from "express";
import { catchAsync } from "../../../shared/catchAsync";
import { IAuthUser } from "../category/category.interface";
import { staffService } from "./staff.service";
import { sendResponse } from "../../../shared/sendResponse";
import httpStatus from "http-status";
const createStaff = catchAsync(async(req:Request, res:Response)=>{
    const storeId = req.params.storeId as string;
    const payload = req.body;
    const user = req.user as IAuthUser;
    const result = await staffService.createStaffIntoDB(storeId,payload,user);
     sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Staff created successfully!",
    data: result,
  });
})

export const staffController = {
    createStaff,
    
}