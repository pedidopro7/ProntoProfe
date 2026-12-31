import { requireStaff } from "@/lib/session";
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui";
import { approveGradeRequest, rejectGradeRequest } from "../actions";
import { dateBR } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const ctx = await requireStaff();
  const { supabase } = ctx;
  const [{ data }, { data: grades }] = await Promise.all([
    supabase.from("grade_change_requests").select("*, user:profiles!grade_change_requests_user_id_fkey(full_name,license_code)").order("status").order("created_at", { ascending: false }).limit(100),
    supabase.from("grades").select("id,name"),
  ]);
  const name = new Map((grades ?? []).map((g) => [g.id, g.name]));
  const fmt = (ids: string[]) => ids.map((i) => name.get(i)).join(" e ") || "—";
  return (
    <>
      <PageHeader title="Alterações de série" subtitle="Aprovações manuais durante o ano letivo. Trocas no início do ano são automáticas (1x/ano)." />
      {erro && <div className="mb-4"><Alert tone="error">Não foi possível concluir. {erro.slice(0, 200)}</Alert></div>}
      {(data ?? []).length ? (
        <Card className="divide-y divide-line">
          {data!.map((r) => (
            <div key={r.id} className="p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><b className="text-navy">{r.user?.full_name}</b> <span className="font-mono text-xs text-muted">{r.user?.license_code}</span></span>
                <span className="flex items-center gap-2">{r.auto_approved && <Badge tone="gray">automática</Badge>}<Badge tone={r.status === "pending" ? "orange" : r.status === "approved" ? "green" : "gray"}>{r.status}</Badge>{dateBR(r.created_at)}</span>
              </div>
              <p className="mt-1">{fmt(r.previous_grade_ids)} → <b>{fmt(r.requested_grade_ids)}</b>{r.wants_dual_position && " · acúmulo de cargo"}</p>
              {r.reason && <p className="mt-1 text-muted">“{r.reason}”</p>}
              {r.status === "pending" && ctx.isAdmin && (
                <form action={approveGradeRequest} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <Input name="note" placeholder="Nota para o professor (opcional)" className="h-9 max-w-sm" />
                  <Button size="sm">Aprovar</Button>
                  <Button size="sm" variant="danger" formAction={rejectGradeRequest}>Recusar</Button>
                </form>
              )}
            </div>
          ))}
        </Card>
      ) : <EmptyState title="Nenhuma solicitação" />}
    </>
  );
}
