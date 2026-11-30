import { getTeam } from "@/lib/admin/team";
import { Dashboard } from "@/components/admin/pages/Dashboard";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { owner, dev } = await getTeam();
  return <Dashboard owner={owner} dev={dev} />;
}
