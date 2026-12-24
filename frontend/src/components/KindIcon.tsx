import { Braces, FileText, Film, Image, Music, Presentation } from "lucide-react";
import type { Kind } from "@/config/formats";

const icons = { image: Image, video: Film, audio: Music, pdf: FileText, document: Presentation, data: Braces };

export function KindIcon({ kind, className = "size-5" }: { kind: Kind; className?: string }) {
  const Icon = icons[kind];
  return <Icon className={className} aria-hidden />;
}
