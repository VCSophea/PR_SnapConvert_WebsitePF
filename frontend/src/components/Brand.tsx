import Link from "next/link";
import { site } from "@/config/site";
import { localePath, type Locale } from "@/i18n/config";
import { LogoMark } from "./LogoMark";

export function Brand({ lang }: { lang: Locale }) {
  return (
    <Link href={localePath(lang)} dir="ltr" className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-[21px] font-extrabold tracking-[-.045em]">
      <LogoMark size={36} />
      {site.name}
    </Link>
  );
}
