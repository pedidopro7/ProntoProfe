import Link from "next/link";
import { requireStaff } from "@/lib/session";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui";
import { dateBR } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireStaff();
  let q = supabase.from("profiles").select("id,full_name,license_code,role,has_dual_position,onboarded_at,suspended_at,created_at,teacher_grades(active,grade:grades(name)),subscriptions(status)").order("created_at", { ascending: false }).limit(200);
  if (sp.q) q = q.or(`full_name.ilike.%${sp.q.replace(/[,()%]/g, "")}%,license_code.ilike.%${sp.q.replace(/[,()%]/g, "")}%`);
  const { data } = await q;
  type R = { id: string; full_name: string | null; license_code: string; role: string; has_dual_position: boolean; onboarded_at: string | null; suspended_at: string | null; created_at: string; teacher_grades: { active: boolean; grade: { name: string } }[]; subscriptions: { status: string }[] };
  return (
    <>
      <PageHeader title="Professores" />
      <form className="mb-4 flex max-w-md gap-2"><Input name="q" defaultValue={sp.q} placeholder="Nome ou código de licença (PP-...)" /><Button variant="navy">Buscar</Button></form>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-left text-xs uppercase text-muted"><tr><th className="p-3">Nome</th><th className="p-3">Licença</th><th className="p-3">Anos</th><th className="p-3">Assinatura</th><th className="p-3">Cadastro</th></tr></thead>
          <tbody className="divide-y divide-line">
            {((data ?? []) as unknown as R[]).map((p) => (
              <tr key={p.id}>
                <td className="p-3"><Link href={`/admin/professores/${p.id}`} className="font-semibold text-navy hover:text-orange-700">{p.full_name ?? "(sem nome)"}</Link>{p.role !== "teacher" && <Badge className="ml-2">{p.role}</Badge>}{p.suspended_at && <Badge tone="red" className="ml-1">suspenso</Badge>}</td>
                <td className="p-3 font-mono text-xs">{p.license_code}</td>
                <td className="p-3">{p.teacher_grades.filter((g) => g.active).map((g) => g.grade.name).join(", ") || "—"}{p.has_dual_position && " (acúmulo)"}</td>
                <td className="p-3">{p.subscriptions[0]?.status ?? "—"}</td>
                <td className="p-3 text-muted">{dateBR(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
