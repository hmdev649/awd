# American Watchmaking Directory

Source for [americanwatchmakingdirectory.org](https://americanwatchmakingdirectory.org).

The site is static and costs nothing to run beyond the domain. Each brand is a text file in `brands/`, [Eleventy](https://www.11ty.dev/) builds the site from those files, and GitHub Actions publishes it to GitHub Pages on every push to `main`.

## How it fits together

| Path | What it is |
|---|---|
| `brands/<slug>.md` | **The data.** One file per brand. Facts go between the `---` lines and descriptions go below them, written in Markdown. |
| `images/logos/` | Original brand logos, referenced by each brand's `logo:` field. The build makes small WebP copies in `/img/logos/`. |
| `_data/places.json` | Map coordinates for each "City, State" in the brand files. Fill it in with `npm run geocode`. |
| `_data/regions.js` | US state and Canadian province codes → names and URL slugs. |
| `_data/tiers.js` | Labels and explanations for the old `made_in_america` badge, which the made-in record replaces. |
| `lib/made-here.js` | The made-in record (`made_here`): the list of parts, assembly stages and country codes, its checks, and how the brand-page table is laid out. |
| `_data/site.js` | Site name, navigation, Formspree form address, Google Analytics ID. |
| `_includes/base.njk` | Shared page layout: header, footer, link-preview tags. |
| `_includes/macros.njk` | Shared pieces: brand card, logo, map. |
| `_includes/brand.njk` | Template for each brand page at `/brands/<slug>/`. |
| `index.njk` | Homepage: search, stats, brand of the week, recently added, map preview. |
| `directory.njk` + `js/directory.js` | The directory. Every card is rendered at build time; the script filters, counts and sorts them and keeps filters in the URL (e.g. `/directory.html?region=US-TX&product=Watches`). |
| `map.njk`, `states.njk`, `state.njk` + `js/map.js` | The map, the state/province index, and one page per state or province at `/states/<name>/`. Maps use MapLibre with free OpenFreeMap tiles (no API key). |
| `suppliers.njk`, `supplier.njk` | The supplier index at `/suppliers/` and one page per kind (straps, parts, tools, accessories), built from each listing's `products`. The kinds, their URLs and intros are in `SUPPLIER_TYPES` in `eleventy.config.js`; a kind with no listings gets no page. |
| `suggest.njk`, `update.njk`, `contact.njk` + `js/forms.js` | Forms. All post to Formspree; `?brand=Name` pre-fills the update form. |
| `about.njk`, `faqs.njk`, `privacy.njk`, `terms.njk` | Text pages. |
| `brands.json.11ty.js`, `american-watch-makers.csv.11ty.js` | Generate the `/brands.json` and `/american-watch-makers.csv` data exports. |
| `lib/validate-brands.js` | Checks every brand file. Bad data fails the build, so it never reaches the live site. |
| `changelog/*.md` + `changelog.njk` | The public changelog at `/changelog/`: one file per update or decision (see `CLAUDE.md`). |
| `scripts/check-links.js` | The weekly health check (see below). |
| `scripts/` | `geocode.js` (map coordinates) and `csv-to-brands.js` (the one-time CSV conversion). |

The site rebuilds every Monday, as well as on every push, so that "Brand of the week" on the homepage rotates.

## Adding or editing a brand

1. Copy an existing file in `brands/` and rename it to the brand's slug: lowercase, with dashes, and `&` written as `and`. For example, "Crown & Buckle" becomes `crown-and-buckle.md`.
2. Fill in the fields:

```yaml
---
name: "Otto Frei"
city: "Oakland"
state: "CA"                 # US state or Canadian province code
country: "US"               # US or CA
website: "https://www.ottofrei.com/"
instagram: "https://www.instagram.com/ottofrei1930/"
email: "info@ottofrei.com"
contact_form:               # optional: the brand's contact page, for brands that prefer it to an email (use one or the other)
contact_name:
contact_title:
founded: 1930               # a year, or leave blank
revived:                    # year a historic brand was revived
products: ["Tools", "Components"]   # Watches, Straps, Accessories, Components, Tools, Restoration
logo: "otto_frei.png"       # file in images/logos/, exact upper/lower case
photos:                     # optional gallery of up to 3 photos (watches, key people, key processes); files go in images/brands/<slug>/
  - { src: "images/brands/otto-frei/bench.jpg", alt: "The Oakland warehouse", caption: "The Oakland warehouse", credit: "Otto Frei" }
status: "active"            # active, upcoming, inactive, defunct
listed: false               # optional: keep the file but leave the brand off the site (e.g. until the brand confirms its details)
verified: ""                # date the brand confirmed its details (intake form or email), YYYY-MM-DD
made_in_america: ""         # designed, assembled, manufactured, components
movements: []               # mechanical, quartz, mecha-quartz, solar, smart
made_here:                  # optional: what the brand told us about where its watches are made (see lib/made-here.js)
  as_of: "2026-12-10"       # when the brand told us
  source: "Reply to our confirmation email"   # or a link to the brand's own page
  design: "US"              # country codes: US, CA, CH, JP, CN ...
  default:                  # applies to every model unless a model below says otherwise
    parts: { movement: { where: "CH", detail: "Sellita SW200" }, case: { where: "US", by: "in-house" } }
    stages: { T2: "US", T3: "US" }   # T0 jewels fitted, T1 movement assembled, T2 cased, T3 strap and final checks
  models:                   # only the models that differ
    - { name: "Field GMT", parts: { dial: { where: "US" } } }
price_range: ""
sources: []                 # URLs the facts came from
instagram_posts: []         # links to our posts featuring this brand
last_updated: "2026-11-07"   # date the listing's facts or text last changed
checked: ""                 # date we last looked it over and it was still right, even if nothing changed
added: "2026-11-07"         # date it was first listed (drives "Recently added")
---

## About

Free-form Markdown. Leave the body empty and the page shows a "profile coming soon" note.

## Making in America

What they make here, and what they source elsewhere.
```

3. If the brand has a new city or state, run `npm run geocode` to put it on the map.
4. Commit and push to `main`. The site rebuilds in about a minute. If a field is wrong, the Actions run fails and says which file and field to fix.

## Health check

`npm run health` visits each listing's website and source links and prints the ones that don't answer, look parked, or now go to a different site. It changes no files. It is run once a week and the results are kept in the maintainer's private tracker, not in this repository or its issues, because they name businesses whose sites are failing.

A flagged link is a prompt to look, not a verdict: a redirect may be a rebrand, and a site that turns away automated visits is listed separately as "couldn't be checked". After looking a listing over, set its `checked` date; change `status` only once it's clear the business has stopped trading.

## If the maintainer is away

The directory is run by one volunteer. It is built so that nothing breaks when nobody is working on it.

**What keeps running on its own**

- **The site.** It is plain files on GitHub Pages, with no server or database to look after. It stays online and unchanged.
- **The forms.** Suggestions and updates still arrive by email. They wait until someone reads them, so replies take longer than the two weeks the [listing policy](https://americanwatchmakingdirectory.org/listing-policy/) aims for.
- **The weekly rebuild** that rotates "Brand of the week". GitHub turns off scheduled runs after 60 days without a commit; the site stays up, and the brand of the week stops changing until the next push.

**What pauses**

- The weekly link check, which runs on the maintainer's computer.
- New listings, confirmations, closures and removals. Nothing on the site changes unless someone pushes to `main`.

**For a stand-in with access to this repository**

- Small fixes follow [Adding or editing a brand](#adding-or-editing-a-brand): edit the file in `brands/`, push, and the build checks it. A bad value fails the build and leaves the live site as it was.
- Follow the rules in `CLAUDE.md`, the [listing policy](https://americanwatchmakingdirectory.org/listing-policy/) and `STYLE.md`, and record anything notable in `changelog/`. Hold back anything that needs a judgment call (additions, removals, closures, claims) until the maintainer is back.
- The maintainer keeps a private list of the project's accounts (domain, email, forms, analytics, Instagram, the tracker) and how to reach each one. Ask the maintainer for it; it is not stored in this repository.

## Running locally

```bash
npm install
npm run serve      # http://localhost:8888, rebuilds on save
npm run build      # writes the site to _site/
```
