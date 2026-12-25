import "server-only";
import { getServerSession } from "next-auth";
import { cache as reactCache } from "react";
import { AuthorizationError } from "@formbricks/types/errors";
import { TUser } from "@formbricks/types/user";
import { getUser } from "@/lib/user/service";
import { authOptions } from "@/modules/auth/lib/authOptions";

/** The signed-in super admin or null. The role in the database is the only thing that counts. */
export const getSuperAdmin = reactCache(async (): Promise<TUser | null> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const user = await getUser(session.user.id);
  return user?.isActive && user.role === "super_admin" ? user : null;
});

/** Call first in every admin page and admin action. The admin layout alone does not protect them. */
export const assertSuperAdmin = async (): Promise<TUser> => {
  const user = await getSuperAdmin();
  if (!user) throw new AuthorizationError("Not authorized");
  return user;
};
