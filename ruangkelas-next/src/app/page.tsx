import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/rbac-policy";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(getRoleHomePath(session.user.role));
  }
  redirect("/login");
}
