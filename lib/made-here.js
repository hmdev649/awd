// The made-in record (`made_here` in a brand file): what a brand says about
// where its watches are designed, where each part is made and where each
// assembly stage happens. Every value is the brand's own statement; anything
// left out is "Not stated", never "made elsewhere".
//
// made_here:
//   as_of: "2026-12-10"                      # when the brand told us
//   source: "Reply to our confirmation email"  # or a link to the brand's own page
//   design: "US"                             # country code
//   default:                                 # applies to every model unless a model says otherwise
//     parts:
//       movement: { where: "CH", detail: "Sellita SW200" }
//       case: { where: "US", by: "in-house" }
//     stages: { T2: "US", T3: "US" }
//     other: [{ name: "Rotor engraving", where: "US" }]
//   models:                                  # only the models that differ
//     - name: "Field GMT"
//       parts: { dial: { where: "US" } }
//       stages: { T1: "US" }

export const PARTS = [
  // Movement: a whole bought-in movement, or broken down for brands that make parts of it
  { key: "movement", label: "Movement", group: "Movement", core: true },
  { key: "plates_bridges", label: "Main plate and bridges", group: "Movement" },
  { key: "wheels", label: "Wheels and pinions", group: "Movement" },
  { key: "escapement", label: "Escapement", group: "Movement" },
  { key: "balance", label: "Balance and hairspring", group: "Movement" },
  { key: "mainspring", label: "Mainspring", group: "Movement" },
  { key: "jewels", label: "Jewels", group: "Movement" },
  { key: "case", label: "Case", group: "Case", core: true },
  { key: "caseback", label: "Caseback", group: "Case" },
  { key: "crown", label: "Crown", group: "Case" },
  { key: "pushers", label: "Pushers", group: "Case" },
  { key: "bezel", label: "Bezel and insert", group: "Case" },
  { key: "crystal", label: "Crystal", group: "Case" },
  { key: "gaskets", label: "Gaskets", group: "Case" },
  { key: "dial", label: "Dial", group: "Dial and hands", core: true },
  { key: "hands", label: "Hands", group: "Dial and hands", core: true },
  { key: "lume", label: "Lume applied", group: "Dial and hands" },
  { key: "bracelet", label: "Bracelet", group: "Strap and bracelet" },
  { key: "strap", label: "Strap", group: "Strap and bracelet" },
  { key: "buckle", label: "Buckle or clasp", group: "Strap and bracelet" },
];

// The watch industry's assembly stages, in plain words
export const STAGES = [
  { key: "T0", label: "Jewels and pivots fitted to the plates and bridges" },
  { key: "T1", label: "Movement assembled and adjusted", core: true },
  { key: "T2", label: "Dial and hands fitted, movement cased", core: true },
  { key: "T3", label: "Strap or bracelet fitted, final checks" },
];

// Countries brands are likely to name. Add more as they come up.
export const COUNTRIES = {
  US: "United States", CA: "Canada", CH: "Switzerland", JP: "Japan", DE: "Germany",
  CN: "China", HK: "Hong Kong", TW: "Taiwan", KR: "South Korea", IT: "Italy",
  FR: "France", GB: "United Kingdom", AT: "Austria", DK: "Denmark", SE: "Sweden",
  NL: "Netherlands", ES: "Spain", PT: "Portugal", IN: "India", TH: "Thailand",
  MX: "Mexico", AU: "Australia",
};

const HOME = new Set(["US", "CA"]);
const PART_KEYS = new Set(PARTS.map((p) => p.key));
const STAGE_KEYS = new Set(STAGES.map((s) => s.key));
const isIsoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

// Problems with one brand's record, as readable messages
export function checkMadeHere(r) {
  const errs = [];
  if (!isObj(r)) return ["made_here must be a set of fields (as_of, source, design, default, models)"];
  for (const k of Object.keys(r)) if (!["as_of", "source", "design", "default", "models"].includes(k)) errs.push(`made_here has an unknown field "${k}"`);
  if (!r.as_of || !isIsoDate(String(r.as_of))) errs.push("made_here.as_of must be the date the brand told us, YYYY-MM-DD in quotes");
  if (!r.source || typeof r.source !== "string") errs.push("made_here.source must say where the record came from (a link or a short description)");
  const where = (v, at) => { if (!COUNTRIES[v]) errs.push(`${at} must be a country code from lib/made-here.js (got "${v}")`); };
  if (r.design != null) where(r.design, "made_here.design");

  const checkSet = (s, at) => {
    if (!isObj(s)) { errs.push(`${at} must be a set of fields (parts, stages, other)`); return; }
    for (const k of Object.keys(s)) if (!["parts", "stages", "other", "design", "name"].includes(k)) errs.push(`${at} has an unknown field "${k}"`);
    if (s.design != null) where(s.design, `${at}.design`);
    if (s.parts != null) {
      if (!isObj(s.parts)) errs.push(`${at}.parts must be a set of parts`);
      else for (const [k, v] of Object.entries(s.parts)) {
        if (!PART_KEYS.has(k)) { errs.push(`${at}.parts has an unknown part "${k}" (allowed: ${[...PART_KEYS].join(", ")})`); continue; }
        if (!isObj(v)) { errs.push(`${at}.parts.${k} must look like { where: "US" }`); continue; }
        where(v.where, `${at}.parts.${k}.where`);
      }
    }
    if (s.stages != null) {
      if (!isObj(s.stages)) errs.push(`${at}.stages must be a set like { T1: "US" }`);
      else for (const [k, v] of Object.entries(s.stages)) {
        if (!STAGE_KEYS.has(k)) errs.push(`${at}.stages has an unknown stage "${k}" (allowed: T0, T1, T2, T3)`);
        else where(v, `${at}.stages.${k}`);
      }
    }
    if (s.other != null) {
      if (!Array.isArray(s.other)) errs.push(`${at}.other must be a list`);
      else for (const o of s.other) {
        if (!isObj(o) || !o.name) errs.push(`${at}.other entries need a name and where`);
        else where(o.where, `${at}.other "${o.name}"`);
      }
    }
  };
  if (r.default != null) checkSet(r.default, "made_here.default");
  if (r.models != null) {
    if (!Array.isArray(r.models)) errs.push("made_here.models must be a list");
    else {
      const names = new Set();
      r.models.forEach((m, i) => {
        if (!isObj(m) || !m.name) { errs.push(`made_here.models entry ${i + 1} needs a name`); return; }
        if (names.has(m.name)) errs.push(`made_here.models lists "${m.name}" twice`);
        names.add(m.name);
        checkSet(m, `made_here.models "${m.name}"`);
      });
    }
  }
  return errs;
}

// One table cell: { where, name, home, detail, by, own } or a "not stated" cell
const cell = (v, own = true) => {
  if (!v) return { stated: false };
  const where = typeof v === "string" ? v : v.where;
  return {
    stated: true, where, name: COUNTRIES[where] || where, home: HOME.has(where),
    detail: v.detail || "", by: v.by || "", own,
  };
};

// The table shown on a brand page: rows of steps, a column for "All models"
// and one per model that differs. Core rows always show (as "Not stated" when
// blank); other rows only when the brand said something about them.
export function buildMadeHere(r) {
  if (!isObj(r)) return null;
  const def = r.default || {};
  const cols = [{ name: (r.models || []).length ? "All other models" : "All models", set: def, isDefault: true }]
    .concat((r.models || []).map((m) => ({ name: m.name, set: m })));

  const valueFor = (col, kind, key) => {
    const own = kind === "design" ? col.set.design : kind === "other" ? (col.set.other || []).find((o) => o.name === key) : (col.set[kind] || {})[key];
    if (own != null) return cell(own, true);
    if (col.isDefault) return kind === "design" ? cell(r.design, true) : cell(null);
    const inherited = kind === "design" ? (def.design ?? r.design) : kind === "other" ? (def.other || []).find((o) => o.name === key) : (def[kind] || {})[key];
    return cell(inherited, false);
  };
  const row = (label, kind, key, core) => {
    const cells = cols.map((c) => valueFor(c, kind, key));
    return core || cells.some((c) => c.stated) ? { label, cells } : null;
  };

  const otherNames = [...new Set(cols.flatMap((c) => (c.set.other || []).map((o) => o.name)))];
  const groups = [
    { name: "Design", rows: [row("Designed in", "design", null, true)] },
    ...[...new Set(PARTS.map((p) => p.group))].map((g) => ({
      name: g,
      rows: PARTS.filter((p) => p.group === g).map((p) => row(p.label, "parts", p.key, p.core)),
    })),
    { name: "Other parts", rows: otherNames.map((n) => row(n, "other", n, true)) },
    { name: "Assembly", rows: STAGES.map((s) => row(s.label, "stages", s.key, s.core)) },
  ].map((g) => ({ ...g, rows: g.rows.filter(Boolean) })).filter((g) => g.rows.length);

  return {
    as_of: String(r.as_of || ""), source: r.source || "",
    sourceIsLink: /^https?:\/\//i.test(r.source || ""),
    columns: cols.map((c) => c.name), multi: cols.length > 1, groups,
  };
}
