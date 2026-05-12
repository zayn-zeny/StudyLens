module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["\"DM Serif Display\"", "serif"],
        sans: ["\"DM Sans\"", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "#1a1a2e",
        parchment: "#f7f5f0",
        accent: "#c8873a",
      },
      boxShadow: {
        soft: "0 20px 60px -30px rgba(15, 23, 42, 0.45)",
      },
    },
  },
  plugins: [],
};
