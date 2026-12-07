import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { buildBootstrapPayload } from "@/lib/bootstrap";
import { AccessDeniedView } from "@/components/layout/AccessDeniedView";
import { LmsWorkspace } from "@/components/layout/LmsWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.user.role !== "admin") {
    return (
      <AccessDeniedView
        currentRole={session.user.role}
        requiredRole="admin"
        userName={session.user.name}
      />
    );
  }
  const initialData = await buildBootstrapPayload(session.user);
  return <LmsWorkspace initialData={initialData} />;
}
