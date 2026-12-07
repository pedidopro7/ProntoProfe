import { notFound } from "next/navigation";
import { Landing01 } from "@/components/landing/landing-01";
import { Landing02 } from "@/components/landing/landing-02";
import { getPublicPlans } from "@/lib/public-plans";

/** Pré-visualização das versões da landing (fora do Google). */
export const metadata = { robots: { index: false, follow: false } };
export const revalidate = 300;
export const dynamicParams = false;
export function generateStaticParams() { return [{ versao: "01" }, { versao: "02" }]; }

const VERSIONS = { "01": Landing01, "02": Landing02 } as const;

export default async function Page({ params }: { params: Promise<{ versao: string }> }) {
  const Landing = VERSIONS[(await params).versao as keyof typeof VERSIONS];
  if (!Landing) notFound();
  return <Landing plans={await getPublicPlans()} />;
}
