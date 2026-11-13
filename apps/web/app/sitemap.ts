import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Public pages only. Keep in sync when adding marketing or tool pages.
const PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/signup", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tools/money-leak-checker", priority: 0.9, changeFrequency: "monthly" },
  { path: "/tools/debt-payoff-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/safe-to-spend-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/paycheck-budget-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/50-30-20-budget-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/subscription-cost-calculator", priority: 0.8, changeFrequency: "monthly" },
  { path: "/donate", priority: 0.4, changeFrequency: "monthly" },
  { path: "/login", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGES.map((p) => ({
    url: `${SITE_URL}${p.path === "/" ? "" : p.path}`,
    lastModified,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
