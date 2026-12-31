import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2" aria-label="ProntoProfe — início">
      <Image src="/brand/mark.png" alt="" width={36} height={36} priority className="h-9 w-9 rounded-lg" />
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight">
          <span className="text-navy">Pronto</span><span className="text-orange">Profe</span>
        </span>
      )}
    </Link>
  );
}
