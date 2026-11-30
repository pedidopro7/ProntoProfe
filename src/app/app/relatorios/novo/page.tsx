import { requireTeacher } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { NewReportForm } from "@/components/report-forms";
export const metadata = { title: "Novo relatório" };
export default async function Page() {
  await requireTeacher();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo relatório" subtitle="Escreva em tópicos curtos. Você revisa tudo antes de imprimir." />
      <Card className="p-5 sm:p-7"><NewReportForm /></Card>
    </div>
  );
}
