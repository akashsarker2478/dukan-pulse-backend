import { prisma } from "../../../lib/prisma";
import ApiError from "../../../shared/apiError";
import { IAuthUser } from "../category/category.interface";
import { INotificationQuery } from "./notification.interface";
import httpStatus from "http-status";

const getMyNotificationsFromDB = async (
  user: IAuthUser,
  query: INotificationQuery,
) => {
  const page = Math.max(Math.floor(Number(query.page)) || 1, 1);
  const limit = Math.min(
    Math.max(Math.floor(Number(query.limit)) || 10, 1),
    100,
  );
  const skip = (page - 1) * limit;

  const where = {
    userId: user.id,
    isRead:
      query.isRead === "true"
        ? true
        : query.isRead === "false"
          ? false
          : undefined,
  };

  const [data, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
  ]);
  return {
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    unreadCount,
    data,
  };
};

const markAsReadIntoDB = async(id:string,user:IAuthUser)=>{
    const result = await prisma.notification.updateMany({
        where:{id, userId:user.id},
        data:{isRead: true}
    })
     if (result.count === 0) {
    throw new ApiError(httpStatus.NOT_FOUND, "Notification not found");
  }
}

const markAllAsReadIntoDB = async (user: IAuthUser) => {
  const result = await prisma.notification.updateMany({
    where: { userId: user.id, isRead: false },
    data: { isRead: true },
  });
  return { updated: result.count };
};

export const notificationService = {
  getMyNotificationsFromDB,
  markAsReadIntoDB,
  markAllAsReadIntoDB,
};
