/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#065F46",
        "on-primary": "#FFFFFF",
        emerald: "#10B981",
        "emerald-hover": "#059669",
        "mint-soft": "#D1FAE5",
        "mint-pill": "#DCFCE7",
        surface: "#F8FAFC",
        "on-surface": "#0F172A",
        "surface-card": "#FFFFFF",
        "on-surface-muted": "#475569",
        "border-subtle": "#E2E8F0",
        normal: "#10B981",
        "normal-container": "#ECFDF5",
        warning: "#A06707",
        "warning-container": "#FEF3C7",
        critical: "#EF4444",
        "critical-container": "#FEE2E2",
        inactive: "#64748B",
        "inactive-container": "#F1F5F9",
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "sans-serif"],
        sans: ['"Inter"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
    },
  },
  plugins: [],
};
