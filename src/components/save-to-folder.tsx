"use client";
import { useState } from "react";
import { FolderPlus } from "lucide-react";
import { Alert, Input, Select } from "@/components/ui";
import { SubmitButton, useKeepForm } from "@/components/ui/client";
import { saveToFolder } from "@/app/app/actions";

/** Guardar em pasta sem sair do material: escolhe uma pasta ou cria na hora. */
export function SaveToFolder({ materialId, folders }: { materialId: string; folders: { id: string; name: string }[] }) {
  const { state, pending, form } = useKeepForm(saveToFolder);
  const [choice, setChoice] = useState(folders[0]?.id ?? "nova");
  return (
    <form {...form} className="space-y-2">
      <input type="hidden" name="material_id" value={materialId} />
      {folders.length > 0 && (
        <Select name="collection_id" aria-label="Pasta" value={choice} onChange={(e) => setChoice(e.target.value)}>
          {folders.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="nova">+ Nova pasta</option>
        </Select>
      )}
      {choice === "nova" && <Input name="new_name" required maxLength={80} placeholder="Nome da pasta. Ex.: Festa junina" aria-label="Nome da nova pasta" />}
      <SubmitButton variant="secondary" className="w-full" disabled={pending}><FolderPlus className="h-4 w-4" />{pending ? "Guardando..." : "Guardar na pasta"}</SubmitButton>
      {state?.error && <Alert tone="error">{state.error}</Alert>}{state?.ok && <Alert tone="success">{state.ok}</Alert>}
    </form>
  );
}
