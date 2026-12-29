/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F6F5F1",
        surface: "#FFFFFF",
        line: "#E6E4DD",
        ink: {
          DEFAULT: "#141413",
          muted: "#57534E",
          subtle: "#8A857E",
        },
        pine: {
          DEFAULT: "#0D4A45",
          dark: "#093834",
          deep: "#0B2F2C",
          soft: "#EAF3F2",
        },
        terracotta: {
          DEFAULT: "#C84B31",
          dark: "#AD3C25",
          soft: "#FDF1EE",
        },
      },
    },
  },
  plugins: [],
};
