import {
  NotificationType,
  UserRole,
  UserStatus,
} from "../../generated/prisma/enums";
import { prisma } from "../lib/prisma";

export const notifyUsers = async (
  userIds: string[],
  data: {
    type: NotificationType;
    title: string;
    message: string;
    storeId?: string;
  },
) => {
  if (userIds.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: userIds.map((userId) => ({ userId, ...data })),
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
};

export const getAdminIds = async () => {
  const admins = await prisma.user.findMany({
    where: {
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    },
    select: { id: true },
  });
  return admins.map((a) => a.id);
};
