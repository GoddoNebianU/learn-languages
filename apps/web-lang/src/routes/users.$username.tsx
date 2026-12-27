import { Outlet, createRoute, lazyRouteComponent } from "@tanstack/react-router";

import { authLayoutRoute } from "@/routes/_auth";

const UserProfilePage = lazyRouteComponent(
  () => import("@/features/profile/components/user-profile-page"),
  "UserProfilePage"
);
const FollowList = lazyRouteComponent(
  () => import("@/features/profile/components/follow-list"),
  "FollowList"
);
const userProfileBaseRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "users/$username",
  component: UserProfileLayout,
});

function UserProfileLayout() {
  return <Outlet />;
}

const userProfileIndexRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "/",
  component: UserProfileIndexPage,
});

function UserProfileIndexPage() {
  const { username } = userProfileIndexRoute.useParams();
  return <UserProfilePage username={username} />;
}

const userFollowersRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "followers",
  component: UserFollowersPage,
});

function UserFollowersPage() {
  const { username } = userFollowersRoute.useParams();
  return <FollowList direction="followers" username={username} />;
}

const userFollowingRoute = createRoute({
  getParentRoute: () => userProfileBaseRoute,
  path: "following",
  component: UserFollowingPage,
});

function UserFollowingPage() {
  const { username } = userFollowingRoute.useParams();
  return <FollowList direction="following" username={username} />;
}

export const userProfileRoute = userProfileBaseRoute.addChildren([
  userProfileIndexRoute,
  userFollowersRoute,
  userFollowingRoute,
]);
