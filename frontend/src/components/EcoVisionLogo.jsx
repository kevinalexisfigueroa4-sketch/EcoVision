import React from "react";

/**
 * Isotipo oficial de EcoVision (Manual de Marca v1.0)
 * - Ojo estilizado en Verde Bosque (#065F46)
 * - Hoja en Verde Esmeralda (#10B981) y Menta Suave (#D1FAE5) en el iris
 * - Respeta tamaño mínimo digital >= 28px y área de seguridad del 25%
 */
export default function EcoVisionLogo({ size = 36, showWordmark = true, subtitle = null, variant = "color" }) {
  const safeSize = Math.max(28, size);
  const strokeMain = variant === "white" ? "#FFFFFF" : "#065F46";
  const irisFill = variant === "white" ? "rgba(255,255,255,0.18)" : "#D1FAE5";
  const leafFill = variant === "white" ? "#FFFFFF" : "#10B981";
  const veinStroke = variant === "white" ? "#065F46" : "#065F46";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className="inline-flex items-center justify-center shrink-0"
        style={{ padding: Math.round(safeSize * 0.12) }}
      >
        <svg
          width={safeSize}
          height={safeSize}
          viewBox="0 0 64 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Isotipo oficial EcoVision"
        >
          <path
            d="M4 24C11.5 11.5 21 6 32 6C43 6 52.5 11.5 60 24C52.5 36.5 43 42 32 42C21 42 11.5 36.5 4 24Z"
            stroke={strokeMain}
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="24" r="11.5" fill={irisFill} stroke={strokeMain} strokeWidth="3.2" />
          <path
            d="M25.5 29.2C25.5 21.5 30.8 16.8 38.5 16.8C38.5 24.4 33.8 30 25.5 29.2Z"
            fill={leafFill}
            stroke={strokeMain}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M25.8 29L35.2 19.6"
            stroke={veinStroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {showWordmark && (
        <div className="leading-tight">
          <span
            className={`font-sans font-bold tracking-tight block ${
              variant === "white" ? "text-white" : "text-primary"
            }`}
            style={{
              fontSize:
                safeSize >= 56 ? "2rem" : safeSize >= 42 ? "1.35rem" : "1.125rem",
            }}
          >
            EcoVision
          </span>
          {subtitle && (
            <span
              className={`text-[11px] font-medium block ${
                variant === "white" ? "text-mint-soft" : "text-on-surface-muted"
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
