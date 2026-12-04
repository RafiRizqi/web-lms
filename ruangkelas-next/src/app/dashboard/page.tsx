import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { buildBootstrapPayload } from "@/lib/bootstrap";
import { LmsWorkspace } from "@/components/layout/LmsWorkspace";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const initialData = await buildBootstrapPayload(session.user);
  return <LmsWorkspace initialData={initialData} />;
}
