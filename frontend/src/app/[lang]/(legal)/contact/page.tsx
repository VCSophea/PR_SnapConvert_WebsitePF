import Link from "next/link";
import { pageMetadata } from "@/config/metadata";
import { site } from "@/config/site";

export const metadata = pageMetadata({
  lang: "en",
  slug: "contact",
  title: "Contact",
  description: `How to reach ${site.name}.`,
  translated: false,
});

export default function Contact() {
  return (
    <>
      <h1>Contact</h1>
      <p>
        The quickest way is the <strong>Feedback</strong> button at the bottom of every page. You can also email us at <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
      <h2>A file doesn&apos;t convert</h2>
      <p>
        Tell us the two formats, roughly how large the file is, and the message you saw. Please don&apos;t send the file itself.
        For very large files, a computer works better than a phone.
      </p>
      <h2>Copyright</h2>
      <p>
        Please read the <Link href="/dmca">copyright page</Link> first. It lists what a notice needs.
      </p>
    </>
  );
}
