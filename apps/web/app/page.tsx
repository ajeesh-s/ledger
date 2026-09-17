// apps/web/app/page.tsx — root redirect to /dashboard
import { redirect } from "next/navigation";

export default function RootPage() {
  redirect("/dashboard");
}
