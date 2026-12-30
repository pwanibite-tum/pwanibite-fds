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
        glovo: {
          yellow: "#FFC244",
          yellowDeep: "#F5B324",
          green: "#00A082",
          greenDark: "#00846B",
          mint: "#E6F5F2",
          mintSoft: "#F2FAF8",
          cream: "#FFF3D6",
          dark: "#1D1D1D",
          muted: "#6E6E6E",
        },
      },
    },
  },
  plugins: [],
};
