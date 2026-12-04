import bcrypt from "bcryptjs";
import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { IAuthUser } from "../category/category.interface";
import { ICreateStaffPayload } from "./staff.interface";
import httpStatus from "http-status";
import { UserRole, UserStatus } from "../../../../generated/prisma/enums";

const createStaffIntoDB = async (
  storeId: string,
  payload: ICreateStaffPayload,
  user: IAuthUser,
) => {
  const store = await checkStoreAccess(storeId, user);

  const normalizedEmail = payload.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (existingUser) {
    throw new ApiError(
      httpStatus.CONFLICT,
      "User with this email already exists",
    );
  }

  const hashedPassword = await bcrypt.hash(payload.password, 10);

  const createdStaff = await prisma.user.create({
    data: {
      name: payload.name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: payload.phone.trim(),
      role: UserRole.STAFF,
      status: UserStatus.ACTIVE,
      storeId,
    },
    omit: { password: true },
  });

  return {
    ...createdStaff,
    storeName: store.name,
    merchantName: (store as { owner?: { name?: string } }).owner?.name ?? null,
  };
};

export const staffService = {
  createStaffIntoDB,
};