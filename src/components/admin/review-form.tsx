import { reviewApprove, reviewApproveAndPublish, reviewRequestChanges } from "@/app/admin/materiais/actions";
import { ACTIVITY_FORMATS, REVIEW_CRITERIA } from "@/lib/constants";
import { Button, Select, Textarea } from "@/components/ui";

/** Checklist de revisão pedagógica. As regras (todos os critérios, quem pode revisar) são validadas no banco. */
export function ReviewForm({ id, format, back, compact = false, allowPublish = true }: {
  id: string; format?: string | null; back?: string; compact?: boolean; allowPublish?: boolean;
}) {
  return (
    <form action={reviewApprove} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      {back && <input type="hidden" name="back" value={back} />}
      <fieldset className={compact ? "grid gap-1.5 sm:grid-cols-2" : "space-y-1.5"}>
        <legend className="sr-only">Critérios de qualidade</legend>
        {REVIEW_CRITERIA.map(([k, label]) => (
          <label key={k} className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" name={`c_${k}`} className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF7A00]" />{label}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm font-semibold text-navy">Formato didático
        <Select name="format" defaultValue={format ?? ""} className="mt-1">
          <option value="">— escolha —</option>
          {Object.entries(ACTIVITY_FORMATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      </label>
      <Textarea name="notes" placeholder="Observações (obrigatório ao pedir correções)" rows={compact ? 2 : 3} aria-label="Observações da revisão" />
      <div className="flex flex-wrap gap-2">
        {allowPublish && <Button formAction={reviewApproveAndPublish} size="sm">Aprovar e publicar</Button>}
        <Button formAction={reviewApprove} size="sm" variant="navy">Aprovar</Button>
        <Button formAction={reviewRequestChanges} size="sm" variant="secondary">Pedir correções</Button>
      </div>
      <p className="text-xs text-muted">Aprovar exige todos os critérios marcados. Nada é aprovado só por ter sido gerado ou importado.</p>
    </form>
  );
}
