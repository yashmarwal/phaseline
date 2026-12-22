# Phaseline corporate redesign: design

Branch `corporate-redesign` (worktree `.claude/worktrees/corporate-redesign`). The live site is untouched; nothing is pushed or deployed from here.

## Why
The current site reads as gimmicky and cartoonish: heavy black card borders with offset shadows, stick-figure illustrations, a glass nav pill with a chat "peek", typewriter and marquee effects, and videos as card covers. The owner wants the calm, credible feel of Razorpay, WordPress.com and Zoho. Content is already correct and does not change.

## Goals
- A corporate B2B look: white surfaces, hairline borders, one calm blue, real hierarchy.
- Problem to solution storytelling that is easy to read: the existing Before / What we built copy and the four step Problem, Meeting, Build, Launch flow become the spine of the site.
- Professional icons, used sparingly and only where they carry meaning.
- No videos, no decorative motion.
- Same words, same links, same forms, same Phase AI chat, same SEO output.

## Non goals / anti goals
- No new claims, numbers, testimonials, logos or people. Anything not already on the site stays off.
- No rewrite of copy. Layout labels may be restyled (sentence case instead of wide tracked capitals) but the words stay.
- No change to the API, database, legal text, blog posts or SEO data.

## Design read
B2B services site for Indian manufacturers, exporters and traders, in a restrained corporate language. Dials: ENERGY 1, RHYTHM 3, MOTION 1.

## Decisions, each with its reason
| Decision | Reason |
|---|---|
| White page, light grey section tint, navy ink, one steel blue for actions and links | Matches the three references (white plus one colour). Navy comes from the existing brand. Blue is the single action colour so buttons are always findable. |
| Brass kept only in the logo mark and the footer rule | One deliberate accent, tied to the brand mark, never on UI controls. |
| IBM Plex Sans (400, 500, 600), self hosted | Engineered, enterprise grotesk that fits "production grade software". Chosen over the default sans roster. One family keeps the page quiet. |
| IBM Carbon icons, 32px grid, filled glyphs in currentColor | Corporate, utilitarian set that pairs with Plex. Used on capability and system lists, checkmarks, contact rows. Not on every heading. |
| Radius 6px controls, 10px cards, no pills except the WhatsApp round button | Pills everywhere is a tell. Small consistent radius reads as software. |
| Hairline 1px borders, shadow only on the open menu, chat panel and WhatsApp button | Elevation marks things that float above the page, nothing else. |
| Phase line motif: a thin line with square nodes through the four step story, the five step process and the problem to result rows | The brand is a line of phases. The story is the product, so the motif carries the story. |
| Problem is shown in neutral grey, result in blue tint | Colour carries meaning (before and after), not decoration. |
| Static project previews (the existing project frames) in a neutral browser frame | Replaces video. Real client UI, consistent frame. |
| No scroll animation, no GSAP, no smooth scroll library | MOTION 1. Faster page, no replays, nothing to fail. |
| Normal full width header with a small contact strip above it; hamburger menu on phones | Same pattern as the three references. Replaces the floating pill, glass lens, nav bubble and bottom tab bar. |
| Phase AI becomes a standard bottom right "Ask Phase AI" launcher and a light chat panel (full width sheet on phones) | Keeps the feature, drops the header tab, peek, rotating lines, glowing ring and orb. |
| Home order: hero, why Phaseline (3 points), problem to launch (4 steps), what we do, work, closing call | Follows the story: claim, proof, how a problem becomes a solution, offer, evidence, next step. |
| Services: three service rows (not three columns), then systems list, Care, comparison table, process link, audit | Each service has different weight (timeline, result, checklist); a row shows them side by side with the problem line first. Avoids the three card template. |

## Approaches considered
- A. Re-skin CSS only: smallest, but thick borders, offsets and illustrations are written into the markup of every page.
- B. Rebuild markup page by page on a small new set of styles, keeping text, ids, links, forms, chat and SEO as they are. Chosen by the owner.
- C. New codebase: risks the chat, forms and SEO for no gain.

## Structure
- `content/pages/*.html`: the six main pages (`main` fragment plus title and description), built into `public/` by `scripts/build-pages.js` with the same layout the legal and blog pages use (`content/legal/_layout.html`), so the header and footer exist in one place.
- `src/input.css`, `src/phase-ai.css`: new styles. `tailwind.config.js` keeps its old token names (blog and legal markup uses them) with new values.
- `public/icons.svg`: Carbon icon sprite. `public/fonts.css`: Plex only.
- `public/site.js`: kept parts only (toast, scroll lock, forms, work filter, matrix tabs, page swap, menu). `motion.js` and `vendor/` removed.
- `public/phase-ai.js`: conversation logic unchanged; interface rebuilt.

## Checks before it is called done
Build passes (SEO checks included). Every page at 1440, 1024, 768 and 390 wide: no overflow, no console errors. Contrast of every text and surface pair. Keyboard: menu, chat, filters, form, tabs. Contact form and chat form submit paths exercised against the real handlers. `npm test` passes.
