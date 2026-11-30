import { requireStaff } from "@/lib/session";
import { AdminShell } from "@/components/admin-shell";
export const metadata = { title: "Painel administrativo", robots: { index: false } };
const ROLE = { admin: "Administrador", editor: "Editor de conteúdo", reviewer: "Revisor pedagógico", teacher: "Professor" };
export default async function L({ children }: { children: React.ReactNode }) {
  const ctx = await requireStaff();
  return <AdminShell role={ROLE[ctx.profile.role]} name={ctx.profile.full_name ?? ""}>{children}</AdminShell>;
}
