import fs from "node:fs";
import { validateBrands } from "./lib/validate-brands.js";

const isListed = (b) => b.data.listed !== false;
const byName = (a, b) => a.data.name.localeCompare(b.data.name, "en", { sensitivity: "base" });

export default function (eleventyConfig) {
  // Hand-written assets and pages that aren't templates are copied through untouched.
  for (const p of ["css", "js", "images", "CNAME"]) {
    eleventyConfig.addPassthroughCopy(p);
  }

  for (const p of ["README.md", "CLAUDE.md", "STYLE.md", "scripts/**", "lib/**", "node_modules/**"]) eleventyConfig.ignores.add(p);

  // All brands, sorted by name. The build fails if any brand file is invalid,
  // so a bad edit can never reach the live site.
  // Brands with `listed: false` are kept in the repo but left off the site.
  eleventyConfig.addCollection("brands", (api) => {
    const all = api.getFilteredByGlob("brands/*.md").sort(byName);
    const errors = validateBrands(all, new Set(fs.readdirSync("images/logos")));
    if (errors.length) {
      throw new Error(`Brand data has ${errors.length} problem(s):\n  - ${errors.join("\n  - ")}`);
    }
    const brands = all.filter(isListed);
    const unplaced = brands.filter((b) => b.data.state && !b.data.place).map((b) => b.page.inputPath);
    if (unplaced.length) {
      console.warn(`[awd] ${unplaced.length} brand(s) have a location that isn't on the map yet. Run "npm run geocode":\n  ${unplaced.join("\n  ")}`);
    }
    return brands;
  });

  // Changelog entries (changelog/*.md), newest first. Each is an update or a
  // decision; decisions have a status. Bad values fail the build.
  eleventyConfig.addCollection("changelog", (api) => {
    const entries = api.getFilteredByGlob("changelog/*.md").sort((a, b) => b.date - a.date || a.data.title.localeCompare(b.data.title));
    const errors = [];
    for (const e of entries) {
      const { title, summary, kind, status } = e.data;
      if (!title || !summary) errors.push(`${e.inputPath}: needs a title and a summary`);
      if (!["update", "decision"].includes(kind)) errors.push(`${e.inputPath}: kind must be "update" or "decision"`);
      if (kind === "decision" && !["decided", "pending", "replaced"].includes(status)) errors.push(`${e.inputPath}: a decision's status must be decided, pending or replaced`);
    }
    if (errors.length) throw new Error(`Changelog has ${errors.length} problem(s):\n  - ${errors.join("\n  - ")}`);
    return entries;
  });

  // One entry per state/province that has at least one brand:
  // { code, name, slug, country, kind, brands: [...] }. US first, then Canada, A-Z.
  eleventyConfig.addCollection("regions", (api) => {
    const groups = new Map();
    for (const b of api.getFilteredByGlob("brands/*.md").filter(isListed).sort(byName)) {
      const r = b.data.region;
      if (!r) continue;
      const key = `${r.country}-${r.code}`;
      if (!groups.has(key)) groups.set(key, { ...r, key, brands: [] });
      groups.get(key).brands.push(b);
    }
    return [...groups.values()].sort((a, b) => (a.country === b.country ? a.name.localeCompare(b.name) : a.country === "US" ? -1 : 1));
  });

  // Supplier pages (/suppliers/<slug>/), one per non-watch product tag, built
  // from each listing's `products`. Types with no listings are left out.
  // { product, slug, name, title, intro, brands: [...] }
  const SUPPLIER_TYPES = [
    { product: "Straps", slug: "straps", name: "Straps", title: "Watch strap suppliers",
      intro: "Businesses that make or sell watch straps and bands, from leather and canvas to rubber and metal." },
    { product: "Components", slug: "parts", name: "Parts and components", title: "Watch part suppliers",
      intro: "Businesses that make or supply watch parts, such as cases, buckles and machined parts." },
    { product: "Tools", slug: "tools", name: "Tools", title: "Watchmaking tool suppliers",
      intro: "Businesses that make or supply tools and equipment for watchmakers." },
    { product: "Accessories", slug: "accessories", name: "Accessories", title: "Watch accessory suppliers",
      intro: "Businesses that make or sell watch accessories, such as rolls, cases, stands and winders." },
  ];
  eleventyConfig.addCollection("supplierTypes", (api) => {
    const brands = api.getFilteredByGlob("brands/*.md").filter(isListed).sort(byName);
    return SUPPLIER_TYPES.map((t) => ({ ...t, brands: brands.filter((b) => (b.data.products || []).includes(t.product)) }))
      .filter((t) => t.brands.length);
  });

  // ---- Filters ----
  // {{ city | location(state, country) }} -> "Oakland, CA" (or the country if both are blank)
  eleventyConfig.addFilter("location", (city, state, country) =>
    [city, state].filter(Boolean).join(", ") || (country === "CA" ? "Canada" : "United States"));
  // Short location for cards and map labels: US brands read "City, ST"; Canadian
  // ones add "Canada" so readers can tell a province from a state.
  eleventyConfig.addFilter("cardLocation", (city, state, country) =>
    country === "CA" && state ? [city, state, "Canada"].filter(Boolean).join(", ")
      : [city, state].filter(Boolean).join(", ") || (country === "CA" ? "Canada" : "United States"));
  eleventyConfig.addFilter("countryName", (c) => ({ US: "United States", CA: "Canada" })[c] || c);
  eleventyConfig.addFilter("readableDate", (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  });
  // Date objects (e.g. page.date) -> "2026-11-14" / "November 2026", in UTC as Eleventy reads them
  // Changelog filter type: open questions and replaced decisions are their own
  // types; everything else is its kind (update or decision).
  const logType = (e) => (["pending", "replaced"].includes(e.data.status) ? e.data.status : e.data.kind);
  eleventyConfig.addFilter("logType", logType);
  eleventyConfig.addFilter("logTypeCounts", (entries) => entries.reduce((c, e) => ((c[logType(e)] = (c[logType(e)] || 0) + 1), c), {}));
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("monthYear", (d) => new Date(d).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }));
  eleventyConfig.addFilter("plainText", (html) => String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
  eleventyConfig.addFilter("truncate", (s, n = 155) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s));
  // Safe to drop inside <script> tags
  eleventyConfig.addFilter("json", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));
  eleventyConfig.addFilter("regionUrl", (r) => (r ? `/states/${r.slug}/` : ""));
  // The collections.regions entry (with its brands) for a brand's region
  eleventyConfig.addFilter("regionGroup", (regions, r) => (r ? regions.find((g) => g.key === `${r.country}-${r.code}`) : null));

  // [{ value, count }] for a field across brands; array fields are flattened
  eleventyConfig.addFilter("facet", (brands, key) => {
    const counts = new Map();
    for (const b of brands) for (const v of [].concat(b.data[key] ?? [])) if (v) counts.set(v, (counts.get(v) || 0) + 1);
    return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || String(a.value).localeCompare(b.value));
  });

  // Newest additions first
  eleventyConfig.addFilter("recentlyAdded", (brands, n = 6) =>
    [...brands].sort((a, b) => String(b.data.added).localeCompare(String(a.data.added)) || byName(a, b)).slice(0, n));

  // A different brand (with a logo) each week; the site rebuilds weekly to rotate it.
  eleventyConfig.addFilter("weeklyPick", (brands) => {
    const pool = brands.filter((b) => b.data.thumb);
    const week = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
    const i = (week * 7919) % pool.length; // stride through the list so neighbors aren't consecutive
    return pool[i];
  });

  // The first paragraph of a brand's description as plain text, cut at a word
  // boundary. Read from the Markdown file so it works before the page renders.
  eleventyConfig.addFilter("excerpt", (b, n = 240) => {
    const body = fs.readFileSync(b.page.inputPath, "utf8").replace(/^---[\s\S]*?\n---\s*/, "");
    const para = body.split(/\n\s*\n/).map((s) => s.trim()).find((s) => s && !s.startsWith("#")) || "";
    const text = para
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/[*_`>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length <= n) return text;
    return text.slice(0, text.lastIndexOf(" ", n)).replace(/[,;:]$/, "") + "…";
  });

  // FAQ groups (from faqs.njk front matter) -> schema.org Question list
  eleventyConfig.addFilter("faqSchema", (groups) =>
    groups.flatMap((g) => g.items).map((i) => ({
      "@type": "Question",
      name: i.q,
      acceptedAnswer: { "@type": "Answer", text: i.a.replace(/<[^>]+>/g, "") },
    })));

  eleventyConfig.addFilter("oldest", (brands) =>
    brands.filter((b) => b.data.founded).sort((a, b) => a.data.founded - b.data.founded)[0]);
  eleventyConfig.addFilter("foundedSince", (brands, year) => brands.filter((b) => b.data.founded >= year).length);
  eleventyConfig.addFilter("names", (brands, n = 3) => brands.slice(0, n).map((b) => b.data.name).join(", "));
  eleventyConfig.addFilter("largest", (regions, n = 12) =>
    [...regions].sort((a, b) => b.brands.length - a.brands.length || a.name.localeCompare(b.name)).slice(0, n));
  eleventyConfig.addFilter("brandCount", (regions) => regions.reduce((sum, r) => sum + r.brands.length, 0));
  eleventyConfig.addFilter("unplaced", (brands) => brands.filter((b) => !b.data.place));
  eleventyConfig.addFilter("placed", (brands) => brands.filter((b) => b.data.place));
  // How many of the regions are US states, and what else is in there, so a count
  // never calls D.C., Puerto Rico or a Canadian province a "state".
  // -> "39 states, plus D.C., Puerto Rico and 6 Canadian provinces"
  eleventyConfig.addFilter("regionSummary", (regions) => {
    const states = regions.filter((r) => r.kind === "state").length;
    const extra = [];
    if (regions.some((r) => r.code === "DC" && r.country === "US")) extra.push("D.C.");
    if (regions.some((r) => r.code === "PR" && r.country === "US")) extra.push("Puerto Rico");
    const prov = regions.filter((r) => r.country === "CA" && r.kind === "province").length;
    const terr = regions.filter((r) => r.country === "CA" && r.kind === "territory").length;
    if (prov) extra.push(`${prov} Canadian province${prov === 1 ? "" : "s"}`);
    if (terr) extra.push(`${terr} Canadian territor${terr === 1 ? "y" : "ies"}`);
    const list = extra.length > 1 ? `${extra.slice(0, -1).join(", ")} and ${extra.at(-1)}` : extra.join("");
    return { states, rest: list, text: `${states} state${states === 1 ? "" : "s"}${list ? `, plus ${list}` : ""}` };
  });
  eleventyConfig.addFilter("withRecord", (brands) => brands.filter((b) => b.data.made_here));
  eleventyConfig.addFilter("others", (brands, self) => brands.filter((b) => b.url !== self));

  // "Houston (3), Austin (2)" style city breakdown
  eleventyConfig.addFilter("topCities", (brands, n = 3) => {
    const counts = new Map();
    for (const b of brands) if (b.data.city) counts.set(b.data.city, (counts.get(b.data.city) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([city, count]) => ({ city, count }));
  });

  // Compact marker data for js/map.js
  eleventyConfig.addFilter("mapPoints", (brands) =>
    brands.filter((b) => b.data.place).map((b) => ({
      n: b.data.name,
      u: b.url,
      l: [b.data.city, b.data.state, b.data.country === "CA" && b.data.state ? "Canada" : ""].filter(Boolean).join(", "),
      lat: b.data.place.lat,
      lng: b.data.place.lng,
      a: b.data.place.approximate || undefined,
      c: b.data.country,
      t: b.data.thumb?.src2x,
      k: b.data.products,
    })));

  return {
    dir: { input: ".", includes: "_includes", data: "_data", output: "_site" },
    templateFormats: ["md", "njk", "11ty.js"],
    markdownTemplateEngine: false,
  };
}
