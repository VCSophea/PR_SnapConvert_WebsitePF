export function JsonLd({ data }: { data: object }) {
  // Escaping "<" keeps text such as "</script>" from ending the tag early.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
