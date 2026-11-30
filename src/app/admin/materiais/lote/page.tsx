import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { BulkUpload } from "@/components/admin/bulk-upload";
import { taxonomy } from "../data";
export default async function Page() {
  const { supabase } = await requireStaff();
  const t = await taxonomy(supabase);
  return (<><PageHeader title="Upload em lote" subtitle="Cada PDF vira um rascunho com os mesmos dados de classificação. Depois, revise títulos e descrições." /><Card className="p-6"><BulkUpload {...t} /></Card></>);
}
