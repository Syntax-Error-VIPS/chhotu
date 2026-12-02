export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "'Noto Sans Devanagari'", "system-ui", "-apple-system", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        elevated: "var(--bg-elevated)",
        hairline: "var(--border-hairline)",
        brand: {
          50: "#EEFBF8",
          100: "#D5F3EC",
          600: "#0F766E",
          700: "#0D635C",
          800: "#0A4F4A",
        },
      },
    },
  },
  plugins: [],
};
