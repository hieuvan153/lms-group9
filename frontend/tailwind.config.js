/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        maroon: {
          DEFAULT: "#8c1d2f",
          dark: "#6a1220",
          soft: "#fbeef0",
        },
        border: "var(--line)",
        input: "var(--line)",
        ring: "#8c1d2f",
        background: "#ffffff",
        foreground: "#1f2937",
        muted: {
          DEFAULT: "#f1f3f6",
          foreground: "#6b7280",
        },
      },
      boxShadow: {
        "2xs": "0 1px rgb(0 0 0 / 0.05)",
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
      borderRadius: {
        xs: "2px",
        lg: "8px",
        md: "6px",
        sm: "4px",
      },
      backdropBlur: {
        xs: "2px",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};

