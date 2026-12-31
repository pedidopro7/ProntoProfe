"use client";
import { useOptimistic, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavorite } from "@/app/app/actions";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";

export function FavoriteButton({ materialId, initial, title, iconOnly = false, className }: { materialId: string; initial: boolean; title?: string; iconOnly?: boolean; className?: string }) {
  const [fav, setFav] = useOptimistic(initial);
  const [, start] = useTransition();
  return (
    <button type="button" aria-pressed={fav} aria-label={iconOnly ? `${fav ? "Tirar dos favoritos" : "Favoritar"}${title ? `: ${title}` : ""}` : undefined}
      className={iconOnly ? cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white text-navy hover:bg-navy-50", className) : buttonClass("secondary", "md", className)}
      onClick={() => start(async () => { setFav(!fav); await toggleFavorite(materialId, !fav); })}>
      <Heart className={cn("h-5 w-5", fav && "fill-orange text-orange")} />{!iconOnly && (fav ? "Favorito" : "Favoritar")}
    </button>
  );
}
