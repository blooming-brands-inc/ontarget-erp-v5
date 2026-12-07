import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/lib/db";
import { renderFeed, type FeedItem } from "@/lib/rss";

/**
 * RSS 2.0 feed for published storefront posts.
 *
 * The previous version served four hard-coded items (home, about, register,
 * login) stamped with the request time, so every poll looked like new content
 * and nothing anyone published was ever in the feed.
 *
 * Only posts whose public page actually renders are emitted: the detail route
 * requires the company to have a slug and `storeBlogEnabled`, and the post to be
 * `PUBLISHED`. A reader must never receive a link that 404s. Deactivated
 * companies are excluded as well - a suspended tenant is not platform content.
 */

// The database is unreachable during `next build`; without this the route is
// prerendered at build time and the build fails.
export const dynamic = "force-dynamic";

const MAX_ITEMS = 50;
const FEED_PATH = "/rss.xml";
const CACHE_CONTROL =
  "public, max-age=600, s-maxage=600, stale-while-revalidate=86400";

export async function GET(request: NextRequest) {
  const root = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );

  const posts = await db.storefrontPost
    .findMany({
      where: {
        status: "PUBLISHED",
        publishedAt: { not: null },
        company: {
          isActive: true,
          storeBlogEnabled: true,
          slug: { not: null },
        },
      },
      orderBy: { publishedAt: "desc" },
      take: MAX_ITEMS,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        seoDescription: true,
        tags: true,
        publishedAt: true,
        updatedAt: true,
        company: { select: { slug: true } },
      },
    })
    .catch((error: unknown) => {
      // Serving an empty 200 would tell every subscriber the archive was
      // deleted. A 503 keeps their last good copy and surfaces the failure in
      // logs instead of hiding it.
      console.error("[rss] could not load published posts:", error);
      return null;
    });

  if (!posts) {
    return new NextResponse("Feed temporarily unavailable\n", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  const newestUpdate = posts[0]?.updatedAt ?? null;
  const etag = `W/"rss-${posts.length}-${newestUpdate ? newestUpdate.getTime() : 0}"`;

  // Conditional GET: polling readers get a 304 instead of the same body.
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch.split(",").some((tag) => tag.trim() === etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: { ETag: etag, "Cache-Control": CACHE_CONTROL },
    });
  }

  const items: FeedItem[] = posts.flatMap((post) => {
    const companySlug = post.company.slug;
    if (!companySlug) return [];

    return [
      {
        id: post.id,
        title: post.title,
        link: new URL(
          `/store/${companySlug}/posts/${post.slug}`,
          root
        ).toString(),
        description: (post.seoDescription || post.excerpt || "").trim() || null,
        categories: (post.tags ?? "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        publishedAt: post.publishedAt ?? post.updatedAt,
      },
    ];
  });

  const body = renderFeed({
    title: "Blooming Brands Inc · OnTarget ERP",
    link: root,
    description:
      "Product updates and articles for OnTarget ERP, published by Blooming Brands Inc.",
    selfLink: new URL(FEED_PATH, root).toString(),
    lastBuildDate: newestUpdate ?? new Date(),
    items,
  });

  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      ETag: etag,
      "Cache-Control": CACHE_CONTROL,
    },
  });
}
