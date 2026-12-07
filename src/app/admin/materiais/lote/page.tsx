import { requireStaff } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { BulkUpload } from "@/components/admin/bulk-upload";
import { taxonomy } from "../data";
export default async function Page() {
  const { supabase } = await requireStaff();
  const t = await taxonomy(supabase);
  return (<><PageHeader title="Upload em lote" subtitle="Vários PDFs de uma vez, todos do mesmo ano, disciplina e mês. O título vem do nome do arquivo." /><Card className="p-6"><BulkUpload {...t} /></Card></>);
}
