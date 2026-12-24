import { pageMetadata } from "@/config/metadata";
import { site } from "@/config/site";

export const metadata = pageMetadata({
  lang: "en",
  slug: "dmca",
  title: "DMCA",
  description: `How copyright holders can contact ${site.name}.`,
  translated: false,
});

export default function Dmca() {
  return (
    <>
      <h1>DMCA and copyright</h1>
      <p>
        {site.name} respects copyright. <strong>We don&apos;t host, store or publish any files.</strong> Most files never leave the
        visitor&apos;s device. Office documents pass through our server for a moment and are deleted right after the conversion.
      </p>
      <h2>Sending a notice</h2>
      <p>
        Because we keep no files, there is usually nothing here to remove. If you still believe that something on this site
        infringes your rights, email{" "}
        <a href={`mailto:${site.contactEmail}?subject=Copyright%20notice`}>{site.contactEmail}</a> and include:
      </p>
      <ul>
        <li>What the copyrighted work is</li>
        <li>The exact address on this site</li>
        <li>Your name, address, phone number and email address</li>
        <li>A statement that you believe in good faith that the use is not authorised</li>
        <li>
          A statement, under penalty of perjury, that your notice is accurate and that you own the work or act for its owner
        </li>
        <li>Your physical or electronic signature</li>
      </ul>
    </>
  );
}
