import { Catalog } from "@/components/catalog";
export const metadata = { title: "Atividades" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Catalog kind="activity" basePath="/app/atividades" sp={await searchParams} />;
}
