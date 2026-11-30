import { Catalog } from "@/components/catalog";
export const metadata = { title: "Jogos" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  return <Catalog kind="game" basePath="/app/jogos" sp={await searchParams} />;
}
