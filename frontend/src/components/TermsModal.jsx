import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";

export default function TermsModal({ open, onClose, onAccept }) {
  const scrollRef = useRef(null);
  const [scrolledEnd, setScrolledEnd] = useState(false);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setScrolledEnd(true);
    }
  };

  // Listener nativo no-pasivo para reducir el scroll con rueda exactamente a la mitad (0.5x)
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      el.scrollTop += e.deltaY * 0.5;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
        setScrolledEnd(true);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-border-subtle overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-primary text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-mint-soft" />
            <h3 className="font-display font-bold text-lg">
              Términos, Condiciones y Tratamiento de Datos (Ley 1581 de 2012)
            </h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="max-h-80 overflow-y-auto px-6 py-5 space-y-4 text-sm text-slate-700 leading-relaxed"
        >
          <p className="font-semibold text-on-surface">
            1. Autorización de Tratamiento de Datos Personales — República de Colombia
          </p>
          <p>
            En cumplimiento de la <strong>Ley Estatutaria 1581 de 2012</strong> y el Decreto 1377 de 2013, al
            registrarse en la plataforma <strong>EcoVision</strong> (Servicio Nacional de Aprendizaje — SENA,
            Programa ADSO), usted autoriza de manera previa, expresa e informada el tratamiento de sus datos
            personales (nombre completo, correo electrónico, rol operativo y marca de tiempo de consentimiento)
            exclusivamente para la gestión de acceso, trazabilidad científica y auditoría del sistema de monitoreo
            de biodiversidad y medio biótico.
          </p>
          <p className="font-semibold text-on-surface">
            2. Alcance del Monitoreo Simulado (Exclusión de Hardware Físico)
          </p>
          <p>
            EcoVision opera mediante nodos virtuales georreferenciados en el departamento del Huila (con estructura
            territorial preparada para los 32 departamentos de Colombia y Bogotá D.C.), alimentados por un simulador
            de telemetría en Python sobre MQTT y Node-RED. Las lecturas microclimáticas, detecciones de anomalías IA
            y avistamientos bióticos tienen fines académicos, investigativos y demostrativos.
          </p>
          <p className="font-semibold text-on-surface">
            3. Seguridad de Credenciales y Control de Acceso (RBAC)
          </p>
          <p>
            Las contraseñas se almacenan únicamente mediante hashing criptográfico unidireccional <code>bcrypt</code>.
            Cada usuario es responsable de la confidencialidad de sus credenciales y de cerrar sesión en equipos
            compartidos. Todas las acciones críticas (modificación de dispositivos, reglas de alerta y atención de
            incidentes) quedan registradas en una bitácora de auditoría inmutable con fecha UTC.
          </p>
          <p className="font-semibold text-on-surface">
            4. Derechos del Titular (Habeas Data)
          </p>
          <p>
            Como titular de la información, usted tiene derecho a conocer, actualizar, rectificar y solicitar la
            supresión de sus datos personales, así como revocar la autorización otorgada comunicándose con el
            administrador del proyecto EcoVision.
          </p>
          <div className="p-3 rounded-lg bg-normal-container border border-emerald/30 text-primary text-xs font-medium">
            Fin del documento legal. Al llegar aquí se habilita el botón de aceptación informada.
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-border-subtle">
          <span className="text-xs text-on-surface-muted">
            {scrolledEnd
              ? "Lectura completa verificada. Puede aceptar los términos."
              : "Desplace el texto hasta el final (100%) para habilitar la aceptación."}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-border-subtle text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!scrolledEnd}
              onClick={() => {
                onAccept();
                onClose();
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
                scrolledEnd
                  ? "bg-primary text-white hover:bg-emerald-hover"
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              He leído y acepto
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
