import { MetadataRoute } from "next";
import { db } from "@/lib/db";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/platform`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/open-source`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/careers`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/press`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/register`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/select-plan`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // Fetch all public storefronts
  try {
    const companies = await db.company.findMany({
      where: {
        isActive: true,
        isStoreEnabled: true,
        slug: {
          not: null,
        },
      },
      select: {
        slug: true,
        updatedAt: true,
      },
    });

    // Published posts are public pages (the detail route requires a company slug,
    // `storeBlogEnabled`, and `status: PUBLISHED`), but they were missing from the
    // sitemap entirely, so nothing linked them to search engines.
    const posts = await db.storefrontPost.findMany({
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
      take: 5000,
      select: {
        slug: true,
        updatedAt: true,
        company: { select: { slug: true } },
      },
    });

    const postRoutes: MetadataRoute.Sitemap = posts.flatMap((post) => {
      const companySlug = post.company.slug;
      if (!companySlug) return [];
      return [
        {
          url: `${baseUrl}/store/${companySlug}/posts/${post.slug}`,
          lastModified: post.updatedAt,
          changeFrequency: "monthly" as const,
          priority: 0.6,
        },
      ];
    });

    const storeRoutes: MetadataRoute.Sitemap = companies.flatMap((company) => [
      {
        url: `${baseUrl}/store/${company.slug}`,
        lastModified: company.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      },
      {
        url: `${baseUrl}/store/${company.slug}/products`,
        lastModified: company.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      },
      {
        url: `${baseUrl}/store/${company.slug}/services`,
        lastModified: company.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      },
    ]);

    return [...staticRoutes, ...storeRoutes, ...postRoutes];
  } catch (error) {
    console.error("Error generating sitemap:", error);
    // Return static routes if database query fails
    return staticRoutes;
  }
}
