import { info, needsServer, pairNames, type Format, type Page } from "@/config/formats";
import type { Dictionary } from "@/i18n";
import { fill } from "@/i18n/fill";

/** Everything a page says about itself, in one shape for the home, category, tool and format pages. */
export function pageContent(t: Dictionary, page?: Page) {
  if (!page) {
    return { name: "", metaTitle: t.meta.title, description: t.meta.description, title: t.hero.title, accent: t.hero.accent, intro: t.hero.intro, howTitle: t.how.title, faqs: t.faq.items, facts: [] };
  }
  if (page.type !== "pair") {
    const { q, a, ...own } = t.pages[page.id];
    const [free, uploaded, large, slow, phone] = t.faq.items;
    const media = page.kind === "video" || page.kind === "audio";
    return {
      ...own, accent: "", facts: [],
      howTitle: page.type === "tool" ? fill(t.how.tool, { name: own.name }) : t.how.title,
      faqs: [{ q, a }, uploaded, large, media ? slow : phone, free],
    };
  }
  const { from, to } = page;
  const names = pairNames(page);
  const fact = (format: Format) => t.facts[format as keyof Dictionary["facts"]] ?? "";
  const say = (text: string) => fill(text, { ...names, about: fact(info(to).kind === "pdf" ? to : from) });
  const { pair } = t;
  return {
    name: say(t.tools.name),
    metaTitle: say(pair.metaTitle),
    description: say(pair.description),
    title: say(t.tools.name),
    accent: pair.accent,
    intro: say(pair.intro),
    howTitle: say(t.how.pair),
    faqs: [
      { q: say(pair.howQ), a: say(pair.howA) },
      { q: say(pair.whereQ), a: say(needsServer(from, to) ? pair.whereServer : pair.whereLocal) },
      { q: say(pair.manyQ), a: say(pair.manyA) },
      t.faq.items[0],
      t.faq.items[info(from).kind === "video" ? 3 : 2],
    ],
    facts: [{ format: from, text: fact(from) }, { format: to, text: fact(to) }],
  };
}
