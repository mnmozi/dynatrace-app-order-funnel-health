/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./ui/**/*.{ts,tsx}"],
  // Disable preflight so Tailwind only adds utility classes and does NOT reset
  // global styles — keeps it from clobbering Strato component styling.
  corePlugins: { preflight: false },
  theme: { extend: {} },
  plugins: [],
};
