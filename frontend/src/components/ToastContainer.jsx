import React from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useTerritory } from "../context/TerritoryContext";

export default function ToastContainer() {
  const { toasts, dismissToast } = useTerritory();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 sm:w-96">
      {toasts.map((t) => {
        const styles =
          t.variant === "critical"
            ? "bg-white border-l-4 border-critical text-on-surface"
            : t.variant === "warning"
            ? "bg-white border-l-4 border-warning text-on-surface"
            : t.variant === "success"
            ? "bg-white border-l-4 border-emerald text-on-surface"
            : "bg-white border-l-4 border-primary text-on-surface";

        const Icon =
          t.variant === "critical" || t.variant === "warning"
            ? AlertTriangle
            : t.variant === "success"
            ? CheckCircle2
            : Info;

        return (
          <div
            key={t.id}
            className={`${styles} rounded-xl shadow-lg border border-border-subtle p-3.5 flex items-start gap-3`}
          >
            <Icon
              className={`w-5 h-5 mt-0.5 shrink-0 ${
                t.variant === "critical"
                  ? "text-critical"
                  : t.variant === "warning"
                  ? "text-warning"
                  : "text-emerald"
              }`}
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide">{t.title}</p>
              <p className="text-xs text-on-surface-muted mt-0.5 break-words">{t.message}</p>
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
