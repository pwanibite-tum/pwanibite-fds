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
        pwani: {
          sand: "#FCE5D4",
          apricot: "#F9C6A8",
          blush: "#FCEAE0",
          coral: "#C94026",
          coralDark: "#AD341D",
          ocean: "#163844",
          oceanDeep: "#13262F",
          mist: "#F3F7F8",
          ink: "#16252B",
          muted: "#5E6B71",
          success: "#0F8A5F",
        },
      },
    },
  },
  plugins: [],
};
