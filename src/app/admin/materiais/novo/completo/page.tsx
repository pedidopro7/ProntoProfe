import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { MaterialForm } from "@/components/admin/material-form";
import { taxonomy } from "../../data";
export default async function Page() {
  const { supabase } = await requireStaff();
  const t = await taxonomy(supabase);
  return (<><PageHeader title="Novo material" subtitle="Formulário detalhado: crie o rascunho e depois envie os PDFs." /><Card className="p-6"><MaterialForm {...t} /></Card></>);
}
