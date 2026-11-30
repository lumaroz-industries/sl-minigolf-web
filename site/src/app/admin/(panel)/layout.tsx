import { AdminNav } from "@/components/admin/AdminNav";
import { AdminFooter } from "@/components/admin/AdminFooter";
import { AdminGate } from "@/components/admin/data";
import { getTeam } from "@/lib/admin/team";
import s from "@/components/admin/admin.module.css";

/** Every admin page: only for signed-in accounts (checked in the browser; the API checks every request too). */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { owner, dev } = await getTeam();
  return (
    <AdminGate>
      <AdminNav signature={{ name: dev.name, url: dev.instagram?.url }} />
      <main className={s.main}>{children}</main>
      <AdminFooter owner={owner} dev={dev} />
    </AdminGate>
  );
}
