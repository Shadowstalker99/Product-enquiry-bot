import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#f6f1e8",
        ink: "#191716",
        graphite: "#34312f",
        ruby: "#8f1d2c",
        teal: "#0f766e",
        saffron: "#b7791f",
        mist: "#e8eef0",
        porcelain: "#fffaf2"
      },
      boxShadow: {
        soft: "0 18px 50px rgba(25, 23, 22, 0.10)"
      }
    },
  },
  plugins: [],
};

export default config;
