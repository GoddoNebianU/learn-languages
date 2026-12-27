import { z } from "zod";
import { getDb } from "@/db";
import { getCurrentUserId } from "../../context";
import { requireActionUser } from "../../action-result";
import { validate } from "../../validate";
import { logActivity } from "../../activity";
import { ACTIVITY_ACTIONS } from "../activity/activity-constants";

const target = z.object({ targetUserId: z.string().min(1) });
const list = z.object({
  username: z.string().min(1),
  direction: z.enum(["followers", "following"]),
});
const select = {
  id: true,
  username: true,
  displayUsername: true,
  image: true,
  userProfile: { select: { bio: true } },
};

export async function actionToggleFollow(input: unknown) {
  const followerId = requireActionUser();
  const { targetUserId: followingId } = validate(input, target);
  if (followerId === followingId)
    return { success: false, message: "Cannot follow yourself" };
  const data = await getDb().$transaction(async (tx) => {
    const pair = { followerId, followingId };
    const { count } = await tx.follow.deleteMany({ where: pair });
    if (!count) await tx.follow.create({ data: pair });
    return {
      isFollowing: !count,
      followersCount: await tx.follow.count({ where: { followingId } }),
    };
  });
  await logActivity({
    userId: followerId,
    action: data.isFollowing
      ? ACTIVITY_ACTIONS.FOLLOW.CREATE
      : ACTIVITY_ACTIONS.FOLLOW.DELETE,
    entityType: "user",
    entityId: followingId,
  });
  return { success: true, message: "OK", data };
}

export async function actionGetFollowStatus(input: unknown) {
  const followerId = getCurrentUserId();
  const { targetUserId: followingId } = validate(input, target);
  const db = getDb().follow;
  const [match, followersCount, followingCount] = await Promise.all([
    followerId
      ? db.findUnique({
          where: { followerId_followingId: { followerId, followingId } },
          select: { id: true },
        })
      : null,
    db.count({ where: { followingId } }),
    db.count({ where: { followerId: followingId } }),
  ]);
  return {
    success: true,
    message: "OK",
    data: { isFollowing: Boolean(match), followersCount, followingCount },
  };
}

export async function actionGetFollowList(input: unknown) {
  const { username, direction } = validate(input, list);
  const profile = await getDb().user.findUnique({
    where: { username },
    select: { id: true, displayUsername: true },
  });
  if (!profile) return { success: false, message: "User not found" };
  const opts = { orderBy: { createdAt: "desc" as const }, take: 50 };
  const db = getDb().follow;
  const users =
    direction === "followers"
      ? (
          await db.findMany({
            ...opts,
            where: { followingId: profile.id },
            select: { follower: { select } },
          })
        ).map((row) => row.follower)
      : (
          await db.findMany({
            ...opts,
            where: { followerId: profile.id },
            select: { following: { select } },
          })
        ).map((row) => row.following);
  return {
    success: true,
    message: "OK",
    data: {
      name: profile.displayUsername || username,
      users: users.map(({ userProfile, ...user }) => ({
        ...user,
        bio: userProfile?.bio ?? null,
      })),
    },
  };
}
