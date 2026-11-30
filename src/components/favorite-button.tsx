"use client";
import { useOptimistic, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavorite } from "@/app/app/actions";
import { buttonClass } from "@/components/ui";

export function FavoriteButton({ materialId, initial }: { materialId: string; initial: boolean }) {
  const [fav, setFav] = useOptimistic(initial);
  const [, start] = useTransition();
  return (
    <button type="button" aria-pressed={fav} className={buttonClass("secondary")}
      onClick={() => start(async () => { setFav(!fav); await toggleFavorite(materialId, !fav); })}>
      <Heart className={fav ? "h-5 w-5 fill-orange text-orange" : "h-5 w-5"} />{fav ? "Favorito" : "Favoritar"}
    </button>
  );
}
