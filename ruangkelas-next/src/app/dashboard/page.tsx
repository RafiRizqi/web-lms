import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/rbac-policy";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  redirect(getRoleHomePath(session.user.role));
}
