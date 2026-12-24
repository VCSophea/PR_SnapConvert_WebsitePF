import Link from "next/link";
import { pageMetadata } from "@/config/metadata";
import { site } from "@/config/site";

export const metadata = pageMetadata({
  lang: "en",
  slug: "privacy-policy",
  title: "Privacy Policy",
  description: `What ${site.name} does and doesn't collect.`,
  translated: false,
});

export default function Privacy() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p>You can use {site.name} without an account. We don&apos;t ask for your name or email address.</p>
      <h2>Files converted on your device</h2>
      <p>
        Images, video, audio, PDF tools and data files such as CSV and JSON are converted by your own browser. These files are never sent to us.
      </p>
      <h2>Files converted on our server</h2>
      <p>
        Conversions from or to Word, Excel, PowerPoint, OpenDocument, RTF and text files need an office program, so they are sent to our server
        over an encrypted connection. The file and its result are deleted as soon as the result has been sent back to you, or right
        after an error. We don&apos;t keep copies, and nobody looks at them. The site shows a notice before such a conversion starts.
      </p>
      <h2>IP addresses</h2>
      <p>
        We count requests per IP address to prevent abuse. We only keep a hashed
        form of the address, for up to ten minutes, or up to seven days if it was blocked for abuse. Technical error logs may be kept for a short time to fix problems.
      </p>
      <h2>Usage statistics</h2>
      <p>
        We are notified when files are converted or a conversion fails, and keep daily totals: the formats, the number of files and
        their size. This does not include your IP address, the name of a file or anything inside it.
      </p>
      <h2>Feedback</h2>
      <p>
        What you write in the feedback form, the contact details you choose to add, and the page you sent it from are
        delivered to our team chat on Telegram and stay there until we delete them. Please don&apos;t include passwords or other
        private information.
      </p>
      <h2>Advertising and cookies</h2>
      <p>
        We don&apos;t set our own tracking cookies. Your light or dark setting is remembered in your browser only. When ads are shown, advertising partners may use cookies or similar
        technology to choose and measure them, under their own privacy policies. You can block these cookies in your
        browser settings.
      </p>
      <h2>Your rights</h2>
      <p>
        Depending on where you live, you may have the right to ask what data is held about you and to have it deleted.
        Write to us through the <Link href="/contact">contact page</Link>.
      </p>
      <h2>Children</h2>
      <p>The service is not aimed at children under 13, and we do not knowingly collect their data.</p>
    </>
  );
}
