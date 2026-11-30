import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { MaterialForm } from "@/components/admin/material-form";
import { taxonomy } from "../data";
export default async function Page() {
  const { supabase } = await requireStaff();
  const t = await taxonomy(supabase);
  return (<><PageHeader title="Novo material" subtitle="Crie o rascunho; depois envie os PDFs e encaminhe para revisão." /><Card className="p-6"><MaterialForm {...t} /></Card></>);
}
