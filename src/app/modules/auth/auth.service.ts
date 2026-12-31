import bcrypt from "bcryptjs";
import { prisma } from "../../../lib/prisma";
import { ILoginPayload, IRegisterMerchantPayload } from "./auth.interface";
import { NotificationType, UserRole, UserStatus } from "../../../../generated/prisma/enums";
import { jwtHelper } from "../../../shared/jwtHelper";
import config from "../../../config";
import ApiError from "../../../shared/apiError";
import httpStatus from "http-status";
import { assertStoreAccessible } from "../../../shared/storeAccess";
import { getAdminIds, notifyUsers } from "../../../shared/notify";

//merchant register
const registerMerchantIntoDB = async (payload: IRegisterMerchantPayload) => {
  const { name, email, password, phone, storeName } = payload;

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });
  if (existingUser) {
    throw new ApiError(
      httpStatus.CONFLICT,
      "User with this email already exists!",
    );
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const result = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        role: UserRole.MERCHANT,
        status: UserStatus.PENDING,
      },
      omit: {
        password: true,
      },
    });

    const newStore = await tx.store.create({
      data: {
        name: storeName,
        ownerId: newUser.id,
        phone: phone,
      },
    });

    return {
      user: newUser,
      store: newStore,
    };
  });
  await notifyUsers(await getAdminIds(), {
    type: NotificationType.STORE_REQUEST,
    title: "New merchant request",
    message: `${result.user.name} applied to open "${result.store.name}"`,
    storeId: result.store.id,
  });
  return result;
};
//merchant login
const loginMerchantIntoDB = async (payload: ILoginPayload) => {
  const { email, password } = payload;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      store: true,
    },
  });
  if (!user) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Invalid email or password!");
  }

  const isPasswordMatched = await bcrypt.compare(password, user.password);
  if (!isPasswordMatched) {
    throw new Error("Invalid email or password!");
  }

  if (user.status === UserStatus.PENDING) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Your account is pending admin approval. Please wait.",
    );
  }

  if (user.status === UserStatus.BLOCKED) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Your account has been deactivated. Please contact support.",
    );
  }
  
    if (user.role === UserRole.STAFF && user.storeId) {
    await assertStoreAccessible(user.storeId);
  }

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    storeId: user.storeId,
  };

  const accessToken = jwtHelper.generateToken(
    tokenPayload,
    config.jwt_access_secret,
    config.jwt_access_expires_in,
  );

  const refreshToken = jwtHelper.generateToken(
    tokenPayload,
    config.jwt_refresh_secret,
    config.jwt_refresh_expires_in,
  );

  const { password: _password, ...userWithoutPassword } = user;
  return { user: userWithoutPassword, accessToken, refreshToken };
};

//get me
const getMe = async (userid: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userid },
    omit: {
      password: true,
    },
    include: {
      store: true,
      ownedStores: true,
    },
  });
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "user not found");
  }

  return user;
};

//refresh Token
const refreshToken = async (token: string) => {
  let decoded;
  try {
    decoded = jwtHelper.verifyToken(token, config.jwt_refresh_secret);
  } catch {
    throw new ApiError(
      httpStatus.UNAUTHORIZED,
      "Invalid or expired refresh token!",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
  });

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Your account is not active!");
  }

  const accessToken = jwtHelper.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      storeId: user.storeId,
    },
    config.jwt_access_secret,
    config.jwt_access_expires_in,
  );

  return { accessToken };
};

const getRegistrationStatusFromDB = async (id: string) => {
  const user = await prisma.user.findFirst({
    where: { id, role: UserRole.MERCHANT },
    select: { status: true },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Registration not found");
  }

  return { status: user.status };
};

export const authService = {
  registerMerchantIntoDB,
  loginMerchantIntoDB,
  getMe,
  refreshToken,
  getRegistrationStatusFromDB
};
