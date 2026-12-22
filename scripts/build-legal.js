#!/usr/bin/env node
// Builds the four legal pages (public/<slug>.html), public/404.html, public/sitemap.xml and public/robots.txt.
//   Text:    content/legal/<slug>.md   (edit these; no layout code in them)
//   Layout:  content/legal/_layout.html (site header, footer and scripts), put together by scripts/lib-layout.js
//   Values:  site.config.json           (business name, email, WhatsApp, hours, location, site URL)
// Run with: node scripts/build-legal.js   (also runs as part of `npm run build`)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
const { render, esc } = require('./lib-layout.js');
const dir = path.join(root, 'content/legal');
const slugs = ['privacy', 'terms', 'cookies', 'cancellation-and-refunds'];


// {{email}} and friends are filled from site.config.json so a changed address only needs editing there
function fill(text) {
  return text
    .replace(/\{\{email\}\}/g, `[${config.contactEmail}](mailto:${config.contactEmail})`)
    .replace(/\{\{whatsapp\}\}/g, `[${config.whatsappNumber}](${config.whatsappLink})`)
    .replace(/\{\{business\}\}/g, config.businessName)
    .replace(/\{\{hours\}\}/g, config.hours)
    .replace(/\{\{location\}\}/g, config.location);
}

// inline: **bold** and [text](url)
function inline(text) {
  return esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
      const external = /^https?:/.test(u);
      return `<a href="${u}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${t}</a>`;
    });
}

function parse(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('Missing front matter in ' + file);
  const meta = {};
  m[1].split('\n').forEach((l) => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  const sections = [];
  m[2].split(/^## /m).slice(1).forEach((chunk) => {
    const nl = chunk.indexOf('\n');
    sections.push({ title: chunk.slice(0, nl).trim(), body: fill(chunk.slice(nl + 1).trim()) });
  });
  return { meta, sections };
}

function body(md) {
  return md.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    if (lines.every((l) => /^- /.test(l))) return `<ul>\n${lines.map((l) => `  <li>${inline(l.slice(2))}</li>`).join('\n')}\n</ul>`;
    return `<p>${inline(block.replace(/\n/g, ' '))}</p>`;
  }).join('\n');
}

const longDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function page({ meta, sections }) {
  // heading numbers end in a zero-width space and the contents numbers come from data-n, so nothing on the page reads as a statistic
  const toc = sections.map((s, i) => `<li><a class="legal-no" href="#section-${i + 1}" data-n="${i + 1}.">${esc(s.title)}</a></li>`).join('\n');
  const secs = sections.map((s, i) => `<section id="section-${i + 1}" class="legal-sec">
  <h2 class="h3"><span class="legal-num">${i + 1}.&#8203;</span> ${esc(s.title)}</h2>
${body(s.body)}
</section>`).join('\n');
  const main = `<main id="main" tabindex="-1">
  <section class="page-hero">
    <div class="wrap">
      <span class="label">Legal</span>
      <h1 class="h1">${esc(meta.title)}</h1>
      <p class="lead">${esc(meta.intro)}</p>
      <p class="small muted" style="margin-top:16px">Last updated: ${longDate(meta.updated)}</p>
    </div>
  </section>
  <section class="sec">
    <div class="wrap page-grid aside-left">
      <nav class="toc sticky-aside" aria-label="Contents">
        <p class="t">Contents</p>
        <ol>
${toc}
        </ol>
      </nav>
      <div class="legal-body">
${secs}
      </div>
    </div>
  </section>
</main>`;
  return render({ title: `${meta.title} | Phaseline`, description: meta.description, main });
}

slugs.forEach((slug) => {
  const parsed = parse(path.join(dir, slug + '.md'));
  if (parsed.meta.slug !== slug) throw new Error(`${slug}.md has slug "${parsed.meta.slug}"`);
  fs.writeFileSync(path.join(root, 'public', slug + '.html'), page(parsed));
  console.log('built public/' + slug + '.html');
});

// 404 page: same header and footer, noindex (build-seo adds the robots tag and leaves it out of the sitemap)
fs.writeFileSync(path.join(root, 'public/404.html'), render({
  title: 'Page not found | Phaseline',
  description: 'This page does not exist.',
  main: `<main id="main" tabindex="-1">
  <section class="page-hero">
    <div class="wrap">
      <span class="label">Error 404</span>
      <h1 class="h1">Page not found</h1>
      <p class="lead">That page does not exist. Try one of these instead.</p>
      <h2 class="label" style="margin-top:28px">Pages you may want</h2>
      <div class="btns">
        <a class="btn btn-primary" href="/">Home</a>
        <a class="btn btn-secondary" href="/services">Services</a>
        <a class="btn btn-secondary" href="/work">Work</a>
        <a class="btn btn-secondary" href="/contact">Contact</a>
      </div>
    </div>
  </section>
</main>`
}));
console.log('built public/404.html');

// sitemap and robots (the four legal pages plus the site's own pages)
// lastmod = date of the last git commit touching the page; where git is not available (the Vercel build) the date already in the sitemap is kept
const sitemapFile = path.join(root, 'public/sitemap.xml');
const prev = {};
if (fs.existsSync(sitemapFile)) for (const m of fs.readFileSync(sitemapFile, 'utf8').matchAll(/<loc>[^<]*\/([^/<]*)<\/loc><lastmod>([^<]+)<\/lastmod>/g)) prev[m[1]] = m[2];
const blog = require('./lib-blog.js').loadPosts();
const lastmod = (p) => {
  if (p === 'blog' && blog.length) return blog.map((b) => b.updated).sort().pop();
  const bp = blog.find((b) => 'blog/' + b.slug === p); if (bp) return bp.updated;
  if (slugs.includes(p)) return parse(path.join(dir, p + '.md')).meta.updated;
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', `public/${p || 'index'}.html`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (d) return d;
  } catch (e) { /* no git here */ }
  return prev[p];
};
const NL = '\n';
const pages = ['', 'work', 'services', 'solutions', 'process', 'about', 'contact', ...slugs, ...(blog.length ? ['blog', ...blog.map((b) => 'blog/' + b.slug)] : [])];
const urls = pages.map((p) => { const d = lastmod(p); return `  <url><loc>${config.siteUrl}/${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`; });
fs.writeFileSync(sitemapFile, ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join(NL));
fs.writeFileSync(path.join(root, 'public/robots.txt'), ['User-agent: *', 'Allow: /', 'Disallow: /api/', '', `Sitemap: ${config.siteUrl}/sitemap.xml`, ''].join(NL));
console.log('built public/sitemap.xml and public/robots.txt');
