/** The public address of the site, used in emails and PDF links. */
export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
