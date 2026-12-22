// The one place a page is put into the site layout (content/legal/_layout.html): used by build-pages.js, build-legal.js and build-blog.js.
const fs = require('fs');
const path = require('path');

const layout = fs.readFileSync(path.join(__dirname, '../content/legal/_layout.html'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// title: the full <title>; current: the nav href to mark as the current page ('/work', '/blog', '/' ...), or none
function render({ title, description, main, current }) {
  let [head, rest] = layout.split('</header>');
  if (current) head = head.split(`<a href="${current}">`).join(`<a href="${current}" aria-current="page">`);
  return (head + '</header>' + rest)
    .replace('{{TITLE}}', esc(title))
    .replace('{{DESCRIPTION}}', esc(description))
    .replace('{{MAIN}}', () => main);
}

module.exports = { render, esc };
