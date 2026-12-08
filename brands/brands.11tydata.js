// Every file in brands/ becomes a page at /brands/<file-name>/,
// unless it has `listed: false` (kept in the repo, left off the site).
import { logoThumb } from "../lib/images.js";
import { buildMadeHere } from "../lib/made-here.js";

export default {
  layout: "brand.njk",
  permalink: (data) => (data.listed === false ? false : `/brands/${data.page.fileSlug}/`),
  eleventyComputed: {
    // { src, src2x } for the resized logo, or null
    thumb: async (data) => (data.logo ? logoThumb(data.logo) : null),
    // { code, name, slug, country, kind } from _data/regions.js, or null
    region: (data) => (data.state ? data.regions[`${data.country}-${data.state}`] || null : null),
    // { lat, lng, approximate } from _data/places.json, or null
    // The made-in record laid out as a table (lib/made-here.js), or null
    record: (data) => (data.made_here ? buildMadeHere(data.made_here) : null),
    place: (data) => (data.state ? data.places[`${data.city || ""}|${data.state}|${data.country}`] || null : null),
  },
};
