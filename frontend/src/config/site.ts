/** The site's real address. Google, the sitemap and the ads all rely on it, so no server setting can change it. */
const home = "https://snapconvert.space";

/** NEXT_PUBLIC_SITE_URL only matters on a developer's computer, where it holds the localhost address. */
const local = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const isLocal =
  process.env.NODE_ENV === "development" || /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(process.env.NEXT_PUBLIC_SITE_URL || "");

export const site = {
  name: "SnapConvert",
  url: isLocal ? local : home,
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@example.com",
  legalUpdated: "December 24, 2026",
};
