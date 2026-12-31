import { Brain, Dices, FlaskConical, Grid3x3, ListOrdered, MessagesSquare, Puzzle, Scissors, Spline, TextSearch, type LucideIcon } from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  "caca-palavras": TextSearch, cruzadinha: Grid3x3, bingo: Dices, "recorte-cole": Scissors, ligar: Spline,
  quadrinhos: MessagesSquare, experimento: FlaskConical, ordenar: ListOrdered, memoria: Brain, "quebra-cabeca": Puzzle,
};
export function TypeIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name] ?? Puzzle;
  return <I className={className} aria-hidden />;
}
