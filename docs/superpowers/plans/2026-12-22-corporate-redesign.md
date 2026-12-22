# Phaseline corporate redesign Implementation Plan

> **For agentic workers:** executed natively in one session (owner asked for the whole site in one pass). Steps use checkboxes.

**Goal:** Replace the gimmicky look with a calm corporate design, content unchanged.
**Architecture:** One shared layout (`content/legal/_layout.html`) builds all pages. Six main pages become `content/pages/*.html` fragments built by `scripts/build-pages.js`. New CSS, Plex fonts, Carbon sprite. Scripts slimmed.
**Tech Stack:** static HTML, Tailwind 3 CLI (+ component CSS), vanilla JS, Node build scripts, Playwright for checks.
**Spec:** `docs/superpowers/specs/2026-12-22-corporate-redesign-design.md`

## Global Constraints
- Copy is unchanged (no em dashes, no jargon). Facts: WhatsApp +91 85954 75007, connect@phaseline.in, 9 AM to 8 PM Mon to Sat, Delhi, replies within 1 hour.
- `build-seo.js` must pass: title <= 60 chars, description <= 155, hours, location, email, phone, FAQ answers, service descriptions and both social links visible on the pages.
- Header, footer, forms, `#phase-ai` chat and `api/*` behave as before. Live branch untouched; no push.

## Review Focus
- Phones (390px): menu opens and closes, no sideways scroll, tap targets >= 44px.
- Page swap keeps working with the new header (current link updates, hash links, Back).
- Chat opens by keyboard, traps focus, closes on Escape, form inside it still sends.
- Contact form: empty, invalid, consent missing, success dialog.
- Comparison table on phones shows one service at a time.

### Task 1: Assets
Files: `public/fonts/*`, `public/fonts.css`, `public/icons.svg`, `content/seo.json` (preloadFonts, themeColor), `public/manifest.webmanifest`.
- [ ] Download Plex Sans 400/500/600 latin + latin-ext; write `fonts.css`; delete old font files.
- [ ] Build `icons.svg` sprite from Carbon icons (`<symbol id="i-<name>">`).
- [ ] Verify files exist; commit.

### Task 2: Styles
Files: `src/input.css`, `src/phase-ai.css`, `tailwind.config.js`.
- [ ] Tokens, base, header, footer, buttons, section patterns, cards, step line, tables, forms, chat; legacy token names kept with new values.
- [ ] Verify with `npm run build` css step; commit.

### Task 3: Layout and page builder
Files: `content/legal/_layout.html`, `scripts/build-pages.js`, `scripts/build-legal.js`, `scripts/build-blog.js`, `scripts/apply-config.js`, `package.json`.
- [ ] New header (contact strip, nav, CTA, menu), footer, script tags.
- [ ] `build-pages.js` reads `content/pages/<name>.html` (front matter title, description) into the layout, sets current nav link.
- [ ] Legal and blog templates use new classes.
- [ ] Verify build; commit.

### Task 4: Six pages
Files: `content/pages/{index,work,services,process,about,contact}.html`.
- [ ] Extract current title and description first; keep ids used by scripts and links.
- [ ] Write each page on the new components; verify copy parity with a script that diffs visible text.

### Task 5: Scripts
Files: `public/site.js`, delete `public/motion.js`, `public/vendor/`, `public/work/*.mp4`; `public/phase-ai.js`; `content/legal/cookies.md`; `STATE-MACHINES.md`; `scripts/test-state-races.js`.
- [ ] Slim `site.js`; menu; page swap.
- [ ] Rebuild chat interface, keep logic.
- [ ] Update docs and cookie text that mention removed storage keys.

### Task 6: Verify
- [ ] `npm run build`, `npm test`, screenshots at four widths for every page, console errors, overflow, contrast, keyboard, form and chat flows, internal link check.
- [ ] Fix findings; commit.
