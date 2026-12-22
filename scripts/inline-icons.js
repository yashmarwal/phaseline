// Puts the icon set inside every built page, so no icon depends on a second file loading.
// Pages reference icons as <use href="#i-name"/>; the symbols live in one hidden <svg id="icon-sprite"> right after <body>.
// Runs last in the build (public/*.html are regenerated from content/ on every build, so this never double-inserts).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'public');
const symbols = (fs.readFileSync(path.join(root, 'icons.svg'), 'utf8').match(/<symbol[\s\S]*?<\/symbol>/g) || []).join('');
if (!symbols) throw new Error('icons.svg has no symbols');
const sprite = '<svg id="icon-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' + symbols + '</svg>';

let pages = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (!e.name.endsWith('.html')) continue;
    let h = fs.readFileSync(f, 'utf8');
    if (!h.includes('icons.svg#') || h.includes('id="icon-sprite"')) continue;
    h = h.split('/icons.svg#').join('#').replace(/<body[^>]*>/, (m) => m + sprite);
    fs.writeFileSync(f, h);
    pages++;
  }
})(root);
console.log('icons inlined in ' + pages + ' pages');
