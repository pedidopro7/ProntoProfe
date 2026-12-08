import { BookOpen, Calculator, FlaskConical, Landmark, Globe2, Palette, Activity, Languages, Book, Monitor } from "lucide-react";
const MAP = { "book-open": BookOpen, calculator: Calculator, flask: FlaskConical, landmark: Landmark, globe: Globe2, palette: Palette, activity: Activity, languages: Languages, monitor: Monitor };
export function SubjectIcon({ name, className = "h-5 w-5" }: { name?: string | null; className?: string }) {
  const I = (name && MAP[name as keyof typeof MAP]) || Book;
  return <I className={className} aria-hidden />;
}
