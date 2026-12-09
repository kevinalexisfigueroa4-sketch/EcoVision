import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, KeyRound, Leaf, Shield, UserCheck, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import TermsModal from "../components/TermsModal";

export default function AuthPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register | forgot | reset
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [rol, setRol] = useState("Biologo");
  const [aceptoTerminos, setAceptoTerminos] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/login", {
        method: "POST",
        body: { correo, password },
      });
      loginSuccess(data);
      navigate("/mapa");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (demoRol) => {
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/demo-login", {
        method: "POST",
        body: { rol: demoRol },
      });
      loginSuccess(data);
      navigate("/mapa");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (!aceptoTerminos) {
      setTermsOpen(true);
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/register", {
        method: "POST",
        body: {
          nombre_completo: nombreCompleto,
          correo,
          password,
          rol,
          acepto_terminos: aceptoTerminos,
        },
      });
      loginSuccess(data);
      navigate("/mapa");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const data = await apiRequest("/api/v1/auth/forgot-password", {
        method: "POST",
        body: { correo },
      });
      setResetToken(data.reset_token);
      setInfo(`Token temporal generado (15 min): ${data.reset_token}`);
      setMode("reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await apiRequest("/api/v1/auth/reset-password", {
        method: "POST",
        body: { token: resetToken, nueva_password: newPassword },
      });
      setInfo("Contraseña restablecida correctamente. Ya puede iniciar sesión.");
      setMode("login");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-surface">
      {/* Split izquierdo: Identidad Bio-Analítica */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-primary via-emerald-900 to-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur">
            <Leaf className="w-6 h-6 text-mint-soft" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-2xl">EcoVision</h1>
            <p className="text-xs text-mint-soft">SENA CIES · ADSO · Colombia</p>
          </div>
        </div>

        <div className="space-y-6 max-w-lg">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-mint-soft text-xs font-semibold">
            Piloto Activo: Huila · 32 Departamentos + Bogotá D.C.
          </span>
          <h2 className="font-display font-extrabold text-4xl leading-tight">
            Monitoreo IoT de Biodiversidad y Medio Biótico en Tiempo Real
          </h2>
          <p className="text-sm text-emerald-100 leading-relaxed">
            Supervisa estaciones virtuales en reservas naturales, detecta valores anómalos con Inteligencia
            Artificial (Z-Score/MAD), valida avistamientos taxonómicos y calcula el Índice de Shannon-Wiener.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur">
              <p className="font-bold text-mint-soft">Arquitectura IoT</p>
              <p className="text-emerald-100 mt-0.5">Python · MQTT · Node-RED · WebSockets</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur">
              <p className="font-bold text-mint-soft">Seguridad y Cumplimiento</p>
              <p className="text-emerald-100 mt-0.5">JWT · bcrypt · RBAC · Ley 1581 de 2012</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-emerald-200/80">
          Kevin Alexis Figueroa Piernagorda — Versión 3.0 (ISO/IEC/IEEE 29148:2018)
        </p>
      </div>

      {/* Split derecho: Formularios */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-border-subtle p-7 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-2xl text-on-surface">
                {mode === "login" && "Iniciar Sesión"}
                {mode === "register" && "Crear Cuenta"}
                {mode === "forgot" && "Recuperar Contraseña"}
                {mode === "reset" && "Definir Nueva Contraseña"}
              </h2>
              <p className="text-xs text-on-surface-muted mt-1">
                Plataforma EcoVision — Acceso seguro con JWT
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-critical-container text-red-900 text-xs font-medium border border-critical/30">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-normal-container text-primary text-xs font-medium border border-emerald/30 break-all">
              {info}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="usuario@ecovision.co"
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Contraseña</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-emerald-hover transition"
              >
                {busy ? "Autenticando..." : "Ingresar a EcoVision"}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button type="button" onClick={() => setMode("forgot")} className="text-primary font-medium hover:underline">
                  ¿Olvidaste tu contraseña?
                </button>
                <button type="button" onClick={() => setMode("register")} className="text-primary font-semibold hover:underline">
                  Crear cuenta nueva
                </button>
              </div>

              {/* Accesos Rápidos Demo por Rol (HU04 / RF-03) */}
              <div className="pt-4 border-t border-border-subtle space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-muted text-center">
                  Acceso Rápido Demo (1 Clic)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemo("Administrador")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-border-subtle hover:border-primary hover:bg-normal-container/40 text-xs font-semibold text-on-surface transition"
                  >
                    <Shield className="w-4 h-4 text-primary" /> Admin
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemo("Biologo")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-border-subtle hover:border-primary hover:bg-normal-container/40 text-xs font-semibold text-on-surface transition"
                  >
                    <UserCheck className="w-4 h-4 text-emerald" /> Biólogo
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDemo("Guardaparque")}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-border-subtle hover:border-primary hover:bg-normal-container/40 text-xs font-semibold text-on-surface transition"
                  >
                    <Users className="w-4 h-4 text-warning" /> Guardaparque
                  </button>
                </div>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Nombre completo</label>
                <input
                  type="text"
                  required
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">
                  Contraseña (mín. 8 caracteres, 1 mayúscula y 1 número)
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Rol solicitado</label>
                <select
                  value={rol}
                  onChange={(e) => setRol(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-sm"
                >
                  <option value="Biologo">Biólogo / Investigador</option>
                  <option value="Guardaparque">Guardaparque / Operador</option>
                </select>
              </div>

              {/* Casilla que dispara el modal de lectura obligatoria (HU02 / RF-02) */}
              <div
                onClick={() => !aceptoTerminos && setTermsOpen(true)}
                className="flex items-start gap-2.5 p-3 rounded-xl border border-border-subtle bg-surface cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={aceptoTerminos}
                  onChange={(e) => {
                    if (e.target.checked) setTermsOpen(true);
                    else setAceptoTerminos(false);
                  }}
                  className="mt-0.5 rounded text-primary focus:ring-primary"
                />
                <span className="text-xs text-on-surface-muted">
                  Acepto los <strong className="text-primary underline">Términos y Condiciones (Ley 1581 de 2012)</strong>.
                  {aceptoTerminos && (
                    <span className="inline-flex items-center gap-1 ml-1 text-emerald font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aceptado
                    </span>
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-emerald-hover transition"
              >
                {busy ? "Creando cuenta..." : "Registrarme"}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs text-primary font-medium hover:underline"
              >
                Ya tengo cuenta — Iniciar sesión
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Correo registrado</label>
                <input
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-emerald-hover"
              >
                <KeyRound className="w-4 h-4" /> Generar enlace temporal (15 min)
              </button>
              <button type="button" onClick={() => setMode("login")} className="w-full text-xs text-primary hover:underline">
                Volver al login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Token de recuperación</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-muted mb-1">Nueva contraseña</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-emerald-hover"
              >
                Guardar nueva contraseña
              </button>
            </form>
          )}
        </div>
      </div>

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => setAceptoTerminos(true)}
      />
    </div>
  );
}
