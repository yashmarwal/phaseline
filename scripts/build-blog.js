#!/usr/bin/env node
// Builds the blog: public/blog/index.html, one page per post (public/blog/<slug>.html) and the RSS feed (public/blog/feed.xml).
//   Posts:   content/blog/<slug>.md  (see scripts/lib-blog.js for the format)
//   Layout:  content/legal/_layout.html  (the site header, footer and scripts)
// The SEO head (canonical, Open Graph, schema) is added afterwards by build-seo.js.
// Run with: node scripts/build-blog.js   (also runs as part of `npm run build`)
const fs = require('fs');
const path = require('path');
const { CATEGORIES, loadPosts, esc, longDate } = require('./lib-blog.js');

const root = path.join(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
const site = config.siteUrl.replace(/\/$/, '');
const { render } = require('./lib-layout.js');
const outDir = path.join(root, 'public/blog');
const posts = loadPosts();

// ---------- checks (the build fails on any of these)
const problems = [];
const known = new Set(['/', '/work', '/services', '/solutions', '/process', '/about', '/contact', '/privacy', '/terms', '/cookies', '/cancellation-and-refunds', '/blog', ...posts.map((p) => '/blog/' + p.slug)]);
const seenT = {}, seenD = {};
const INDEX = { seoTitle: 'Blog: Websites, Software & AI for Indian B2B', description: 'Guides and case studies from the Phaseline team on websites, business systems, AI and growing a B2B business online in India.' };
for (const p of posts) {
  const full = `${p.seoTitle} | Phaseline`;
  if (full.length > 60) problems.push(`${p.file}: seoTitle makes a ${full.length}-character title (limit 60): ${full}`);
  if (p.description.length > 155 || p.description.length < 70) problems.push(`${p.file}: description is ${p.description.length} characters (70 to 155)`);
  if (seenT[full]) problems.push(`${p.file}: same title as ${seenT[full]}`); else seenT[full] = p.file;
  if (seenD[p.description]) problems.push(`${p.file}: same description as ${seenD[p.description]}`); else seenD[p.description] = p.file;
  if (p.words < 600) problems.push(`${p.file}: only ${p.words} words (minimum 600)`);
  if (p.heads.filter((h) => h.level === 2).length < 3) problems.push(`${p.file}: needs at least 3 "##" sections`);
  for (const u of p.links) {
    if (/^https?:/.test(u)) continue;
    const clean = u.split('#')[0].split('?')[0];
    if (!u.startsWith('/') || !known.has(clean)) problems.push(`${p.file}: broken internal link ${u}`);
  }
}

// ---------- page pieces
const pageFrom = (title, description, main) => render({ title: `${title} | Phaseline`, description, main, current: '/blog' })
  .replace(/(<meta name="description"[^>]*>\r?\n)/, `$1  <link rel="alternate" type="application/rss+xml" title="Phaseline Blog" href="/blog/feed.xml">\n`);

const card = (p) => `<li><a class="bcard" href="/blog/${p.slug}">
  <span class="cat">${esc(CATEGORIES[p.category].label)}</span>
  <h3 class="h4">${esc(p.title)}</h3>
  <p>${esc(p.description)}</p>
  <span class="rt">${p.minutes} min read</span>
</a></li>`;

function indexMain() {
  const cats = Object.keys(CATEGORIES).filter((c) => posts.some((p) => p.category === c));
  const jump = cats.map((c) => `<a class="chip" href="#${c}">${esc(CATEGORIES[c].label)}</a>`).join('\n          ');
  const sections = cats.map((c, i) => `  <section id="${c}" class="sec${i % 2 ? ' sec-tint' : ''}">
    <div class="wrap">
      <div class="sec-head">
        <h2 class="h2">${esc(CATEGORIES[c].label)}</h2>
        <p>${esc(CATEGORIES[c].blurb)}</p>
      </div>
      <ul class="bgrid">
${posts.filter((p) => p.category === c).map(card).join('\n')}
      </ul>
    </div>
  </section>`).join('\n');
  return `<main id="main" tabindex="-1">
  <section class="page-hero">
    <div class="wrap">
      <nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="/">Home</a></li><li aria-hidden="true">/</li><li aria-current="page">Blog</li></ol></nav>
      <h1 class="h1" style="margin-top:20px">The Phaseline Blog</h1>
      <p class="lead">Notes from the Phaseline team on websites, business systems, AI and growing a B2B business online in India. Plain language, no hype, and every claim about our own work comes from projects we have actually built.</p>
      <div class="chips" style="margin-top:24px">
        ${jump}
      </div>
    </div>
  </section>
${sections}
</main>`;
}

function postMain(p, i) {
  const cat = CATEGORIES[p.category];
  const h2 = p.heads.filter((h) => h.level === 2);
  const tocLinks = h2.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('');
  const toc = h2.length >= 4 ? tocLinks : '';
  const sameCat = posts.filter((x) => x.category === p.category);
  const at = sameCat.findIndex((x) => x.slug === p.slug);
  const related = [];
  for (let k = 1; related.length < 3 && k < posts.length; k++) {
    const cand = sameCat.length > 3 ? sameCat[(at + k) % sameCat.length] : posts[(i + k) % posts.length];
    if (cand.slug !== p.slug && !related.includes(cand)) related.push(cand);
  }
  return `<main id="main" tabindex="-1">
  <article>
    <header class="page-hero">
      <div class="wrap">
        <nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="/">Home</a></li><li aria-hidden="true">/</li><li><a href="/blog">Blog</a></li><li aria-hidden="true">/</li><li aria-current="page">${esc(p.seoTitle)}</li></ol></nav>
        <a class="chip" style="margin-top:20px" href="/blog#${p.category}">${esc(cat.label)}</a>
        <h1 class="h1" style="margin-top:16px">${esc(p.title)}</h1>
        <p class="lead">${esc(p.description)}</p>
        <p class="small muted" style="margin-top:20px">By the Phaseline team &middot; <time datetime="${p.date}">${longDate(p.date)}</time>${p.updated !== p.date ? ` &middot; Updated <time datetime="${p.updated}">${longDate(p.updated)}</time>` : ''} &middot; ${p.minutes} min read</p>
      </div>
    </header>
    <div class="sec">
      <div class="wrap page-grid${toc ? ' has-aside' : ''}">
        <div style="min-width:0;max-width:46rem">
${toc ? `          <details class="toc" style="margin-bottom:32px"><summary>In this article</summary><ol>${toc}</ol></details>\n` : ''}          <div class="prose">
${p.html}
          </div>
        </div>
${toc ? `        <aside class="sticky-aside toc-side"><nav class="toc" aria-label="In this article"><p class="t">In this article</p><ol>${toc}</ol></nav></aside>\n` : ''}      </div>
    </div>
  </article>
  <section class="sec sec-dark">
    <div class="wrap band">
      <div>
        <h2 class="h2">Have a project in mind? Talk directly with the team.</h2>
        <p>We build the website and the systems behind it, and send every enquiry to your WhatsApp.</p>
      </div>
      <div class="btns" style="flex:none"><a class="btn btn-light" href="/contact">Talk to the Team</a></div>
    </div>
  </section>
  <section class="sec" aria-label="More from the blog">
    <div class="wrap">
      <h2 class="h2">Keep reading</h2>
      <ul class="bgrid">
${related.map(card).join('\n')}
      </ul>
      <p style="margin-top:32px"><a class="link" href="/blog">All posts</a></p>
    </div>
  </section>
</main>`;
}

// ---------- write
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (f.endsWith('.html') && f !== 'index.html' && !posts.some((p) => f === p.slug + '.html')) fs.unlinkSync(path.join(outDir, f));   // a deleted post disappears
fs.writeFileSync(path.join(outDir, 'index.html'), pageFrom(INDEX.seoTitle, INDEX.description, indexMain()));
posts.forEach((p, i) => fs.writeFileSync(path.join(outDir, p.slug + '.html'), pageFrom(p.seoTitle, p.description, postMain(p, i))));

// RSS feed
const rfc = (iso) => new Date(iso + 'T09:00:00Z').toUTCString();
fs.writeFileSync(path.join(outDir, 'feed.xml'), ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>',
  `<title>Phaseline Blog</title><link>${site}/blog</link><description>${esc(INDEX.description)}</description><language>en-IN</language>`,
  ...posts.map((p) => `<item><title>${esc(p.title)}</title><link>${site}/blog/${p.slug}</link><guid isPermaLink="true">${site}/blog/${p.slug}</guid><pubDate>${rfc(p.date)}</pubDate><category>${esc(CATEGORIES[p.category].label)}</category><description>${esc(p.description)}</description></item>`),
  '</channel></rss>', ''].join('\n'));

if (problems.length) { console.error('Blog check FAILED:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log(`blog: index + ${posts.length} posts + feed (all checks passed)`);
