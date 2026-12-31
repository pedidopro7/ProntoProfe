import { AppShell } from "@/components/app-shell";
import { requireTeacher } from "@/lib/session";
import { abbreviateName } from "@/lib/format";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const ctx = await requireTeacher();
  const [{ count: total }, { count: read }] = await Promise.all([
    ctx.supabase.from("notifications").select("id", { count: "exact", head: true }),
    ctx.supabase.from("notification_reads").select("notification_id", { count: "exact", head: true }),
  ]);
  return (
    <AppShell name={abbreviateName(ctx.profile.full_name) || "Professor(a)"} grades={ctx.allYears ? "Equipe" : ctx.grades.map((g) => g.name).join(" · ")}
      unread={Math.max(0, (total ?? 0) - (read ?? 0))} isStaff={ctx.isStaff}>
      {children}
    </AppShell>
  );
}
