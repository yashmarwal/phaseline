# State machines in the site

The site has no framework, so its "state" lives in booleans, CSS classes, `data-*` attributes and timers. Each machine below is where one of those groups of state is kept, the states it moves through, and the rule that keeps it safe. Read the row before changing the code it names. Search the file for the quoted `STATE "..."` comments to jump to the code.

## Rules that apply to all of them

1. **One owner per piece of state.** If two places can set it, give each its own name in a set or counter (see scroll lock and chat busy) instead of a shared boolean.
2. **Anything that finishes later must check it is still wanted.** A fetch or timer that completes after the user moved on must stop quietly (see page swap, chat close).
3. **Overlays use the shared scroll lock**, `window.lockScroll(name, on)` in `public/site.js`. It locks the page scroller (`<html>`), never the body: a body with overflow hidden becomes its own scroll box and the sticky header scrolls away. Never set overflow on either directly.
4. **Reduced motion** is read once when `phase-ai.js` loads. The rest of the site has no scripted motion (hover and focus transitions are CSS only).

## The machines

| Machine | File | States | Where the state lives | The rule |
|---|---|---|---|---|
| **Page swap** (in-site navigation) | `site.js` `go()` / `swap()` | idle → fetching → swapped → idle | `navSeq`, `navigating`, `pages` (promise cache), `history.state.y` | Only the latest `go()` may finish. A swap that is no longer current returns before touching the page. |
| **Overlay ↔ history** | `site.js` MutationObserver | no overlay ↔ some overlay open | `overlayWasOpen`, `history.state.overlay`, `overlayBack`, popstate handlers in `site.js` and `phase-ai.js` | One history entry for any number of overlays (thank-you dialog, chat panel). Opening adds it, closing removes it. `closing` counts as closed. |
| **Scroll lock** | `site.js` `lockScroll()` | unlocked ↔ locked | `scrollHolders` set (`thanks`, `chat`) | Locked while any holder exists. |
| **Phone menu** | `site.js` `setMenu()` | closed ↔ open | `#menu[hidden]`, `aria-expanded` on `.menu-btn` | Closes on a link, on Escape, on a click outside the header, on a page swap and when the window grows past 900px. |
| **Contact form** | `site.js` `submitProjectBrief()` / `sendLead()` | idle → sending → thank-you dialog or error toast | `form.dataset.sending`, button `disabled`, `aria-busy` | One send at a time. Succeeds if either the database save or the email works. |
| **Thank-you dialog** | `site.js` `showConfirmation()` / `closeConfirmationModal()` | hidden ↔ open | `#confirmation-modal[hidden]`, `confFrom` (where focus returns) | Holds the `thanks` scroll lock. Escape, the Close button and a click outside close it. Tab stays inside. |
| **Chat panel** | `phase-ai.js` `open()` / `close()` | closed → open → closing → closed | `S.open`, `drawer.dataset.state`, `drawer.hidden`, `scrim.hidden`, `closeTimer` | A reopen or second close replaces `closeTimer`, so an old close never cuts a newer one short. Full screen on phones. |
| **Chat busy lock** | `phase-ai.js` `setBusy()` | unlocked ↔ locked | `busyBy` set (`turn`, `form`), `drawer.dataset.busy`, send button | Locked while a question is being answered or the form is sending. Each releases only its own name. |
| **Chat conversation** | `phase-ai.js` | not started → started → (form open → sent) | `S.started`, `S.formOpen`, `S.loading` / `S.data`, `S.msgs`, `S.aiUsed` | Messages live in memory only. |
| **Small widgets** | `site.js` | one state each | Services comparison: `data-tier` + `aria-pressed`; Work filter: `aria-pressed` + the `hidden` attribute on each case and on `#more-situations` (shown only for "All"); diagrams: a one-time IntersectionObserver reveal (`fc-armed` then `in`), skipped under reduced motion | State is in the DOM. It resets whenever the page is swapped. |
| **Server guards** | `api/chat.js`, `api/contact.js` | request passes each guard in order or is stopped | database counts per visitor hash (hour) and global (day); in-memory counters as a floor | Chat: method → origin → key → input → counts → hourly → daily → model. Contact: honeypot → fill time → consent → validity → links → rate. Bot-shaped contact requests get a quiet 200. |

## Known, left alone on purpose

- Back during a page swap does not cancel it when the target is the page already shown.

## Checking a change

The races above are the ones that fail silently. After editing any machine, run `BASE=http://localhost:3000 node scripts/test-state-races.js` (needs the site running and Playwright: `npm i --no-save playwright && npx playwright install chromium`). It checks: two quick link clicks while one page is slow, the chat opened and closed (scroll lock), the chat closed, reopened and closed again within 150 ms, Back while the chat is open, and a question answered while the chat form is sending. It prints `ok` or `BUG` for each and exits 1 on any `BUG`.
