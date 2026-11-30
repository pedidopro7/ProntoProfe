import { SiteFooter, SiteHeader } from "@/components/site/chrome";
export default function L({ children }: { children: React.ReactNode }) {
  return <><SiteHeader /><main className="min-h-[60vh]">{children}</main><SiteFooter /></>;
}
