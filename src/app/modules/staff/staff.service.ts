import bcrypt from "bcryptjs";
import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { checkStoreAccess } from "../../../shared/storeAccess";
import { IAuthUser } from "../category/category.interface";
import { ICreateStaffPayload, IUpdateStaffPayload, IUpdateStaffStatusPayload } from "./staff.interface";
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

const getAllStaffFromDB = async (storeId: string, user: IAuthUser) => {
  await checkStoreAccess(storeId, user);
  return prisma.user.findMany({
    where: {
      storeId,
      role: UserRole.STAFF,
    },
    orderBy: {
      createdAt: "desc",
    },
    omit: {
      password: true,
    },
  });
};

const getSingleStaffFromDB = async (
  storeId: string,
  staffId: string,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);
  const staff = await prisma.user.findFirst({
    where: {
      id: staffId,
      storeId,
      role: UserRole.STAFF,
    },
    omit: { password: true },
  });
  if (!staff) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "Staff member not found in this store",
    );
  }
  return staff;
};

const updateStaffStatusIntoDB = async (
  storeId: string,
  staffId: string,
  payload:IUpdateStaffStatusPayload,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const existingStaff = await prisma.user.findFirst({
    where: {
      id: staffId,
      storeId,
      role: UserRole.STAFF,
    },
  });

  if (!existingStaff) {
    throw new ApiError(httpStatus.NOT_FOUND, "Staff member not found in this store");
  }

  return prisma.user.update({
    where: {
      id: staffId,
    },
    data: {
      status:payload.status
    },
    omit: { password: true },
  });
};

const updateStaffIntoDB = async (
  storeId: string,
  staffId: string,
  payload: IUpdateStaffPayload,
  user: IAuthUser,
) => {
  await checkStoreAccess(storeId, user);

  const staff = await prisma.user.findFirst({
    where: { id: staffId, storeId, role: UserRole.STAFF },
  });

  if (!staff) {
    throw new ApiError(httpStatus.NOT_FOUND, "Staff member not found in this store");
  }

  const email = payload.email?.trim().toLowerCase();

  if (email && email !== staff.email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(httpStatus.CONFLICT, "User with this email already exists");
    }
  }

  return prisma.user.update({
    where: { id: staffId },
    data: {
      name: payload.name?.trim() || staff.name,
      email: email || staff.email,
      phone: payload.phone?.trim() || staff.phone,
    },
    omit: { password: true },
  });
};

export const staffService = {
  createStaffIntoDB,
  getAllStaffFromDB,
  getSingleStaffFromDB,
  updateStaffStatusIntoDB,
  updateStaffIntoDB
};
