"use server";

import { revalidatePath } from "next/cache";
import { logger } from "@formbricks/logger";
import { ZId } from "@formbricks/types/common";
import { deleteUser, getUser } from "@/lib/user/service";
import { assertSuperAdmin } from "@/lib/user/super-admin";

export async function deleteAdminUserAction(
  userId: string
): Promise<{ success: true } | { success: false; message: string }> {
  const admin = await assertSuperAdmin();
  const id = ZId.parse(userId);

  if (id === admin.id) return { success: false, message: "You cannot delete your own account here." };

  try {
    const user = await getUser(id);
    if (!user) return { success: false, message: "This user no longer exists." };
    if (user.role === "super_admin") {
      return { success: false, message: "A super admin cannot be deleted." };
    }

    await deleteUser(id);
  } catch (error) {
    logger.error(error, "Error deleting user from the admin area");
    return { success: false, message: "The user could not be deleted. Please try again." };
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { success: true };
}
