import { Catalog } from "@/components/catalog";
export const metadata = { title: "Avaliações" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Catalog kind="assessment" basePath="/app/avaliacoes" sp={await searchParams} />;
}
