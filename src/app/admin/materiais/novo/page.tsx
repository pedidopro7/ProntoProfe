import { requireStaff } from "@/lib/session";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { QuickUpload } from "@/components/admin/quick-upload";
import { taxonomy } from "../data";

export const metadata = { title: "Enviar material" };

export default async function Page() {
  const ctx = await requireStaff();
  const t = await taxonomy(ctx.supabase);
  return (
    <>
      <PageHeader title="Enviar material" subtitle="Escolha o PDF, para quais anos e disciplina, e publique. Só professores desses anos terão acesso." actions={<ButtonLink href="/admin/materiais/novo/completo" variant="secondary" size="sm">Formulário detalhado</ButtonLink>} />
      <Card className="max-w-3xl p-6"><QuickUpload {...t} canPublish={["reviewer", "admin"].includes(ctx.profile.role)} /></Card>
    </>
  );
}
