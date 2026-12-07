import { Landing02 } from "@/components/landing/landing-02";
import { getPublicPlans } from "@/lib/public-plans";

export const revalidate = 300;

/** Landing ativa: 02 (compacta). A 01 fica guardada em /landing/01. */
export default async function Home() {
  return <Landing02 plans={await getPublicPlans()} />;
}
