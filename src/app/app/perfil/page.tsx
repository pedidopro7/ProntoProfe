import { UserRound as UserRound } from "lucide-react";
import { requireTeacher } from "@/lib/session";
import { Badge, Button, buttonClass, Card, Disclosure, PageHeader } from "@/components/ui";
import { ProfileForm, GradeChangeForm, DeleteAccountForm } from "@/components/profile-forms";
import { NewPasswordForm } from "@/components/auth-forms";
import { cancelGradeRequest, removeDevice, contestAlert } from "./actions";
import { dateBR, deviceName } from "@/lib/format";

export const metadata = { title: "Meu perfil" };

const STATUS = { pending: ["Em análise", "orange"], approved: ["Aprovada", "green"], rejected: ["Não aprovada", "red"], canceled: ["Cancelada", "gray"] } as const;

export default async function Page() {
  const ctx = await requireTeacher();
  const { supabase, profile, user } = ctx;
  const [{ data: grades }, { data: reqs }, { data: devices }, { data: alerts }] = await Promise.all([
    profile.network_id ? supabase.from("grades").select("id,name").eq("network_id", profile.network_id).eq("is_active", true).order("position") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    supabase.from("grade_change_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("user_devices").select("id,label,last_seen_at").eq("user_id", user.id).order("last_seen_at", { ascending: false }),
    supabase.from("abuse_alerts").select("id,alert_type,created_at,status").eq("user_id", user.id).in("status", ["open", "reviewing", "actioned"]),
  ]);
  const names = new Map((grades ?? []).map((g) => [g.id, g.name]));
  const pending = (reqs ?? []).find((r) => r.status === "pending");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader icon={<UserRound />} title="Meu perfil" subtitle={user.email} />
      <Card className="p-5 sm:p-6"><h2 className="mb-4 text-lg font-extrabold text-navy">Dados pessoais</h2><ProfileForm name={profile.full_name ?? ""} marketing={profile.marketing_opt_in} /></Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-extrabold text-navy">Ano(s) escolar(es)</h2>
        <p className="mt-1 text-sm text-muted">Atual: <b className="text-navy">{ctx.allYears ? "conta da equipe, com acesso a todos os anos" : ctx.grades.map((g) => g.name).join(" e ") || "nenhum ano definido"}</b>{profile.has_dual_position && " · acúmulo de cargo"} · Licença individual <b className="text-navy">{profile.license_code}</b></p>
        <div className="mt-5">
          {pending ? (
            <div className="rounded-xl bg-orange-soft p-4 text-sm">
              Solicitação em análise: <b>{pending.requested_grade_ids.map((id: string) => names.get(id)).join(" e ")}</b> (enviada em {dateBR(pending.created_at)}).
              <form action={cancelGradeRequest} className="mt-2"><input type="hidden" name="id" value={pending.id} /><Button size="sm" variant="secondary">Cancelar solicitação</Button></form>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted">Mudou de turma? Em janeiro e fevereiro a alteração é imediata (uma vez por ano). Durante o ano letivo, nossa equipe analisa a solicitação.</p>
              <GradeChangeForm grades={grades ?? []} current={ctx.allYears ? [] : ctx.grades.map((g) => g.id)} dual={profile.has_dual_position} />
            </>
          )}
        </div>
        {(reqs ?? []).length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-bold text-navy">Histórico</p>
            <ul className="mt-2 divide-y divide-line text-sm">
              {reqs!.map((r) => { const st = STATUS[r.status as keyof typeof STATUS]; return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{r.previous_grade_ids.map((id: string) => names.get(id)).join(" e ") || "—"} → <b>{r.requested_grade_ids.map((id: string) => names.get(id)).join(" e ")}</b></span>
                  <span className="flex items-center gap-2"><Badge tone={st[1]}>{st[0]}</Badge><span className="text-muted">{dateBR(r.created_at)}</span></span>
                  {r.review_note && <span className="w-full text-xs text-muted">Nota da equipe: {r.review_note}</span>}
                </li>); })}
            </ul>
          </div>
        )}
      </Card>

      <Disclosure title="Alterar senha"><NewPasswordForm /></Disclosure>

      <Disclosure title="Aparelhos conectados" hint={(alerts ?? []).length ? "Há um alerta de uso na sua conta" : "Onde você já usou o ProntoProfe"} open={(alerts ?? []).length > 0}>
        <p className="mt-1 text-sm text-muted">Usar celular, computador pessoal e o da escola é normal. Se não reconhecer algum acesso, encerre todas as sessões e troque sua senha.</p>
        <ul className="mt-3 divide-y divide-line text-sm">
          {/* agrupa registros do mesmo navegador/sistema; mantém o acesso mais recente */}
          {[...new Map((devices ?? []).map((d) => [deviceName(d.label), d] as const).reverse()).entries()].reverse().map(([name, d]) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2"><span className="truncate">{name}<span className="block text-xs text-muted">Último download: {dateBR(d.last_seen_at)}</span></span>
              <form action={removeDevice}><input type="hidden" name="id" value={d.id} /><button className="h-11 px-3 text-sm font-semibold text-muted hover:text-red-700">Remover</button></form></li>
          ))}
          {!(devices ?? []).length && <li className="py-2 text-muted">Nenhum dispositivo registrado ainda.</li>}
        </ul>
        <form action="/auth/sair?scope=global" method="post" className="mt-4"><Button variant="secondary" size="sm">Encerrar todas as sessões</Button></form>
        {(alerts ?? []).length > 0 && (
          <div className="mt-5 rounded-xl bg-orange-soft p-4 text-sm">
            <p className="font-bold text-navy">Há um alerta de uso na sua conta.</p>
            <p className="text-muted">Se você acredita que é um engano, conte para nós — analisamos cada caso com cuidado.</p>
            <form action={contestAlert} className="mt-2 space-y-2"><textarea name="message" aria-label="Explique o que aconteceu" required minLength={10} className="w-full rounded-lg border border-line p-2" rows={3} placeholder="Explique o que aconteceu" /><Button size="sm" variant="navy">Enviar contestação</Button></form>
          </div>
        )}
      </Disclosure>

      <Disclosure title="Seus dados e exclusão da conta" hint="Baixar uma cópia (LGPD) ou encerrar a conta">
        <p className="mt-1 text-sm text-muted">Baixe uma cópia dos seus dados pessoais e conteúdos.</p>
        <a href="/api/conta/exportar" className={buttonClass("secondary", "md", "mt-3")}>Exportar meus dados (JSON)</a>
        <div className="mt-6 border-t border-line pt-5"><h3 className="font-bold text-red-700">Excluir conta</h3><div className="mt-2"><DeleteAccountForm /></div></div>
      </Disclosure>
    </div>
  );
}
