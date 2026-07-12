import { verifyAdminSession } from "@/lib/auth/admin-auth";
import { serviceGetAdminSettings } from "@/modules/admin/admin-service";
import { AdminLogin } from "./AdminLogin";
import { AdminSettings } from "./AdminSettings";

export default async function AdminPage() {
  const isAuthenticated = await verifyAdminSession();

  if (!isAuthenticated) {
    return <AdminLogin />;
  }

  // Read through the service layer so secrets (LLM/TTS API keys, SMTP
  // password) are masked via maskSecret() before reaching the client bundle.
  const result = await serviceGetAdminSettings();
  if (!result.success || !result.data) {
    return <AdminLogin />;
  }

  return <AdminSettings initialSettings={result.data} />;
}
