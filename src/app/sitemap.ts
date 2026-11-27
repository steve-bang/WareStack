import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { LESSONS } from "@/config/training";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/problems", "/solutions", "/pricing", "/about", "/contact", "/register", "/training", ...LESSONS.map((l) => `/training/${l.slug}`), "/privacy", "/terms", "/security"];
  return paths.map((p) => ({ url: `${SITE.url}${p}`, changeFrequency: "monthly", priority: p === "/" ? 1 : 0.6 }));
}
