import { AdminShell } from "@/components/admin/AdminShell";

export const metadata = {
  title: "admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminShell />;
}
