/**
 * RSS 2.0 rendering, kept free of database and Next.js imports so it can be
 * exercised directly (feed bugs are almost always escaping or date bugs, and
 * both are pure functions of the input).
 */

export type FeedItem = {
  /** Stable identifier. Slugs change; ids do not. */
  id: string;
  title: string;
  link: string;
  description?: string | null;
  categories?: string[];
  publishedAt: Date;
};

export type FeedChannel = {
  title: string;
  link: string;
  description: string;
  /** Absolute URL of the feed itself, for the atom:link rel="self". */
  selfLink: string;
  lastBuildDate: Date;
  language?: string;
  generator?: string;
  items: FeedItem[];
};

/** XML 1.0 has five predefined entities; a bare `&` alone makes a feed invalid. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RSS 2.0 dates are RFC 822; `toUTCString()` produces RFC 1123, which is accepted. */
export function toRfc822(date: Date): string {
  return date.toUTCString();
}

export function renderFeed(channel: FeedChannel): string {
  const items = channel.items
    .map((item) => {
      const lines: Array<string | null> = [
        "    <item>",
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(item.id)}</guid>`,
        `      <pubDate>${toRfc822(item.publishedAt)}</pubDate>`,
        item.description
          ? `      <description>${escapeXml(item.description)}</description>`
          : null,
        ...(item.categories ?? []).map(
          (category) => `      <category>${escapeXml(category)}</category>`
        ),
        "    </item>",
      ];

      return lines.filter((line): line is string => line !== null).join("\n");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channel.title)}</title>
    <link>${escapeXml(channel.link)}</link>
    <description>${escapeXml(channel.description)}</description>
    <language>${escapeXml(channel.language ?? "en-us")}</language>
    <lastBuildDate>${toRfc822(channel.lastBuildDate)}</lastBuildDate>
    <generator>${escapeXml(channel.generator ?? "OnTarget ERP")}</generator>
    <atom:link href="${escapeXml(
      channel.selfLink
    )}" rel="self" type="application/rss+xml"/>
${items ? `${items}\n` : ""}  </channel>
</rss>
`;
}
