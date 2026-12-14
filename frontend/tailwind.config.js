/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta Cromática Oficial — Manual de Marca EcoVision v1.0
        primary: "#065F46", // Verde Bosque
        "on-primary": "#FFFFFF",
        emerald: "#10B981", // Verde Esmeralda (botones primarios, normal/en línea)
        "emerald-hover": "#059669",
        "mint-soft": "#D1FAE5", // Menta Suave (item activo sidebar, píldoras)
        "mint-pill": "#D1FAE5",
        surface: "#F8FAFC", // Gris Piedra (fondo general lienzo)
        "on-surface": "#0F172A", // Pizarra Oscuro (texto principal)
        "surface-card": "#FFFFFF", // Blanco Puro (sidebar, cabecera, tarjetas)
        "on-surface-muted": "#64748B", // Gris Pizarra (subtítulos, Próximamente)
        "border-subtle": "#E2E8F0", // Borde Sutil (1px solid #E2E8F0)
        normal: "#10B981",
        "normal-container": "#D1FAE5",
        warning: "#F59E0B", // Ámbar Alerta
        "warning-container": "#FEF3C7",
        critical: "#EF4444", // Rojo Crítico
        "critical-container": "#FEE2E2",
        inactive: "#64748B",
        "inactive-container": "#F1F5F9",
      },
      fontFamily: {
        display: ['"Inter"', '"Segoe UI"', "Arial", "sans-serif"],
        sans: ['"Inter"', '"Segoe UI"', "Arial", "sans-serif"],
        mono: ['"JetBrains Mono"', "Consolas", "monospace"],
      },
      borderRadius: {
        lg: "8px",
        xl: "12px",
        "2xl": "12px",
      },
    },
  },
  plugins: [],
};
