#!/usr/bin/env node
// Builds the six main pages (public/index.html, work, services, process, about, contact) from content/pages/<name>.html.
//   Each source file: a front matter block (title, description) and the page's <main> element.
//   The header, footer and scripts come from content/legal/_layout.html (see scripts/lib-layout.js).
// Run with: node scripts/build-pages.js   (also runs as part of `npm run build`)
const fs = require('fs');
const path = require('path');
const { render } = require('./lib-layout.js');

const root = path.join(__dirname, '..');
const pages = ['index', 'work', 'services', 'solutions', 'process', 'about', 'contact'];

for (const name of pages) {
  const raw = fs.readFileSync(path.join(root, 'content/pages', name + '.html'), 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`content/pages/${name}.html: missing front matter`);
  const meta = {};
  m[1].split('\n').forEach((l) => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  if (!meta.title || !meta.description) throw new Error(`content/pages/${name}.html: title and description are required`);
  const html = render({ title: meta.title, description: meta.description, main: m[2].trim(), current: name === 'index' ? '/' : '/' + name });
  fs.writeFileSync(path.join(root, 'public', name + '.html'), html);
  console.log('built public/' + name + '.html');
}
