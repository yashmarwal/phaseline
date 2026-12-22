// The design tokens and components live in src/input.css. Tailwind is kept for its reset and the few utility classes (sr-only, hidden, responsive show/hide) used in markup.
module.exports = {
  content: ["./public/**/*.{html,js}"],
  theme: { extend: { fontFamily: { sans: ["IBM Plex Sans", "system-ui", "sans-serif"] } } },
};
