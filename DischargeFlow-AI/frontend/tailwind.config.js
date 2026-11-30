/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#eef4fb",
          100: "#d8e5f5",
          600: "#173c6a",
          700: "#112f54",
          800: "#0d2340",
          900: "#08182e",
          950: "#051020"
        },
        teal: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e"
        }
      }
    }
  },
  plugins: []
};
