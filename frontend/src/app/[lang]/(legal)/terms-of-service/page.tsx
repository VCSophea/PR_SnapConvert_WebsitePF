import Link from "next/link";
import { pageMetadata } from "@/config/metadata";
import { site } from "@/config/site";

export const metadata = pageMetadata({
  lang: "en",
  slug: "terms-of-service",
  title: "Terms of Service",
  description: `The rules for using ${site.name}.`,
  translated: false,
});

export default function Terms() {
  return (
    <>
      <h1>Terms of service</h1>
      <p>By using {site.name} you agree to these terms. If you don&apos;t agree with them, please don&apos;t use the site.</p>
      <h2>What the service does</h2>
      <p>
        {site.name} changes files from one format into another. Images, video, audio, PDF tools and data files are
        converted by your own browser. Office documents, and PDF files turned into Word, are converted on our server and deleted right after.
      </p>
      <h2>Your responsibilities</h2>
      <ul>
        <li>Convert only files you own, files you have permission to use, or files the law allows you to copy.</li>
        <li>Don&apos;t use the service for anything illegal, and don&apos;t upload files made to harm it.</li>
        <li>Don&apos;t send automated requests, overload the service or try to get around its limits.</li>
        <li>Keep your original files. Check the result before you delete anything.</li>
      </ul>
      <h2>Copyright</h2>
      <p>
        Your files stay yours, and so do the results. Copyright holders can contact us through the{" "}
        <Link href="/dmca">copyright page</Link>.
      </p>
      <h2>No affiliation</h2>
      <p>
        {site.name} is independent. Word, Excel, PowerPoint, iPhone and other names on this site belong to their owners
        and are used only to say which files work.
      </p>
      <h2>No warranty</h2>
      <p>
        The service is provided as is. Some conversions change how a file looks or lose quality, and we can&apos;t promise that
        every file will work or that the site will always be available. As far as the law allows, we are not liable for losses that come from using it.
      </p>
      <h2>Open-source software</h2>
      <p>
        Video and audio are converted by{" "}
        <a href="https://github.com/ffmpegwasm/ffmpeg.wasm" rel="noopener">FFmpeg</a>, licensed under the GPL version 2 or later, and HEIC photos are
        opened by <a href="https://github.com/hoppergee/heic-to" rel="noopener">heic-to</a>, licensed under the LGPL version 3. The links lead to their
        source code. Both run in your browser as separate programs.
      </p>
      <h2>Changes</h2>
      <p>We may update these terms. The date below shows the latest version.</p>
    </>
  );
}
