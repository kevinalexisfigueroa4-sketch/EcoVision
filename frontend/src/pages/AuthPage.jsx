import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Radio } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import EcoVisionLogo from "../components/EcoVisionLogo";
import TermsModal from "../components/TermsModal";

const INPUT_CLASS =
  "w-full h-11 rounded-xl border border-[#CBD5E1] bg-white text-sm text-on-surface placeholder:text-slate-400 " +
  "focus:border-emerald focus:ring-2 focus:ring-emerald/20 focus:outline-none transition " +
  "[&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0F172A]";

export default function AuthPage() {
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register | forgot | reset
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const isRegister = mode === "register";

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden grid grid-cols-1 lg:grid-cols-2 bg-[#F8FAFC]">
      {/* PANEL IZQUIERDO: Profundidad atmosférica, dosel tropical, topografía SVG y red IoT */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-gradient-to-br from-[#022C22] via-[#043D30] to-[#064E3B] text-white">
        {/* Capa 1: Fotografía sutil de bosque de niebla / dosel tropical (22% opacidad) */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.22] scale-105"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1600&q=80')",
          }}
        />

        {/* Capa 2: Mesh / gradiente radial oscuro para contraste impecable */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, rgba(16,185,129,0.22) 0%, rgba(2,44,34,0.55) 55%, rgba(2,44,34,0.92) 100%)",
          }}
        />

        {/* Capa 3: Curvas de nivel topográficas SVG (10% opacidad) + red de nodos IoT */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 800 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {/* Curvas de nivel topográficas */}
          <g stroke="#A7F3D0" strokeOpacity="0.11" strokeWidth="1.2">
            <path d="M-80 140 C 120 90, 260 220, 480 170 C 660 130, 740 240, 880 190" />
            <path d="M-60 220 C 140 160, 290 300, 510 245 C 680 205, 760 310, 890 265" />
            <path d="M-90 320 C 130 265, 310 390, 530 330 C 700 285, 770 390, 880 350" />
            <path d="M-70 430 C 150 375, 320 495, 540 440 C 710 395, 780 495, 890 455" />
            <path d="M-80 560 C 160 500, 310 620, 550 560 C 710 520, 790 615, 900 570" />
            <path d="M-60 690 C 170 630, 330 740, 560 680 C 710 640, 780 730, 890 690" />
            <ellipse cx="620" cy="210" rx="145" ry="72" />
            <ellipse cx="620" cy="210" rx="95" ry="44" />
            <ellipse cx="170" cy="640" rx="160" ry="78" />
            <ellipse cx="170" cy="640" rx="100" ry="46" />
          </g>

          {/* Enlaces de telemetría entre nodos IoT */}
          <g stroke="#34D399" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="4 6">
            <line x1="165" y1="215" x2="545" y2="180" />
            <line x1="545" y1="180" x2="650" y2="430" />
            <line x1="165" y1="215" x2="290" y2="590" />
            <line x1="290" y1="590" x2="650" y2="430" />
          </g>

          {/* 4 Nodos IoT luminosos */}
          {[
            { cx: 165, cy: 215 },
            { cx: 545, cy: 180 },
            { cx: 650, cy: 430 },
            { cx: 290, cy: 590 },
          ].map((pt, i) => (
            <g key={i}>
              <circle cx={pt.cx} cy={pt.cy} r="14" fill="#34D399" fillOpacity="0.14" className="animate-pulse" />
              <circle cx={pt.cx} cy={pt.cy} r="4.5" fill="#34D399" />
              <circle cx={pt.cx} cy={pt.cy} r="2" fill="#ECFDF5" />
            </g>
          ))}
        </svg>

        {/* Bloque Superior: Logo + Badge Glassmorphism */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <EcoVisionLogo size={44} variant="white" />
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-medium text-emerald-50">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#34D399]" />
            </span>
            Piloto Activo: Huila · 32 Departamentos
          </div>
        </div>

        {/* Bloque Central: Título principal + Eslogan */}
        <div className="relative z-10 space-y-5 max-w-xl my-auto py-8">
          <h2 className="font-sans font-bold text-4xl xl:text-[42px] text-white leading-[1.14] tracking-tight">
            Monitoreo IoT de Biodiversidad y Medio Biótico{" "}
            <span className="text-[#6EE7B7]">en Tiempo Real</span>
          </h2>
          <p className="text-lg font-medium text-emerald-100/90 tracking-tight">
            Cada señal cuenta. Cada especie importa.
          </p>
        </div>

        {/* Bloque Inferior: Tarjeta viva decorativa del ecosistema */}
        <div className="relative z-10 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 space-y-3 max-w-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#34D399]/15 border border-[#34D399]/30 flex items-center justify-center text-[#6EE7B7] shrink-0">
                <Radio className="w-4 h-4" />
              </div>
              <p className="font-mono text-xs font-semibold text-white truncate">
                DEV-HUI-01 · Bosque Seco La Tatacoa
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#34D399]/20 border border-[#34D399]/30 text-[11px] font-semibold text-[#6EE7B7] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
              En línea
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-xs">
            <div className="px-2.5 py-1.5 rounded-lg bg-black/15">
              <span className="text-emerald-100/70 text-[10px] block">Red Activa</span>
              <span className="font-semibold text-white">8/8 Estaciones</span>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-black/15">
              <span className="text-emerald-100/70 text-[10px] block">Telemetría</span>
              <span className="font-semibold text-white">42 Sensores</span>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-black/15">
              <span className="text-emerald-100/70 text-[10px] block">Biodiversidad</span>
              <span className="font-semibold text-[#6EE7B7]">Shannon 2.84 H'</span>
            </div>
          </div>
        </div>
      </div>

      {/* PANEL DERECHO: Gris piedra #F8FAFC con textura sutil de puntos + Tarjeta de Login */}
      <div
        className={`flex items-center justify-center bg-[#F8FAFC] ${isRegister ? "p-4 sm:p-6" : "p-6 sm:p-10"}`}
        style={{
          backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        <div
          className={`w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-xl shadow-slate-200/50 ${
            isRegister ? "p-6 sm:p-7 space-y-4" : "p-8 sm:p-10 space-y-6"
          }`}
        >
          <div className="lg:hidden pb-3 border-b border-border-subtle">
            <EcoVisionLogo size={34} />
          </div>

          <div>
            <h2 className="font-sans font-bold text-2xl text-on-surface tracking-tight">
              {mode === "login" && "Iniciar Sesión"}
              {mode === "register" && "Crear Cuenta"}
              {mode === "forgot" && "Recuperar Contraseña"}
              {mode === "reset" && "Definir Nueva Contraseña"}
            </h2>
            <p className="text-xs text-on-surface-muted mt-1.5">
              {mode === "login" && "Ingresa tus credenciales para acceder a la plataforma"}
              {mode === "register" && "Completa tus datos para solicitar acceso a EcoVision"}
              {mode === "forgot" && "Generaremos un enlace temporal de restablecimiento"}
              {mode === "reset" && "Define una contraseña segura para tu cuenta"}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-critical-container text-red-900 text-xs font-medium border border-critical/30">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-mint-soft text-primary text-xs font-medium border border-emerald/30 break-all">
              {info}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Correo electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} pl-10 pr-3.5`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                    aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.99] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all cursor-pointer disabled:opacity-60"
              >
                {busy ? "Autenticando..." : "Iniciar Sesión"}
              </button>

              <div className="flex items-center justify-between text-xs pt-1.5">
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="text-on-surface-muted hover:text-primary font-medium transition-colors"
                >
                  ¿Olvidaste tu contraseña?
                </button>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-primary hover:text-emerald-hover font-semibold transition-colors"
                >
                  Crear cuenta nueva
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
                  <input
                    type="text"
                    required
                    value={nombreCompleto}
                    onChange={(e) => setNombreCompleto(e.target.value)}
                    placeholder="Tu nombre"
                    className={`${INPUT_CLASS} !h-10 px-3`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Rol solicitado</label>
                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value)}
                    className={`${INPUT_CLASS} !h-10 px-3`}
                  >
                    <option value="Biologo">Biólogo / Investigador</option>
                    <option value="Guardaparque">Guardaparque / Operador</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-3`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña <span className="font-normal text-on-surface-muted">(mín. 8, 1 mayúscula y 1 número)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-9`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Casilla que dispara el modal de lectura obligatoria (HU02 / RF-02) */}
              <div
                onClick={() => !aceptoTerminos && setTermsOpen(true)}
                className="flex items-start gap-2.5 p-2.5 rounded-xl border border-border-subtle bg-surface cursor-pointer"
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
                <span className="text-xs text-on-surface-muted leading-snug">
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
                className="w-full h-10 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
              >
                {busy ? "Creando cuenta..." : "Registrarme"}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs text-primary hover:text-emerald-hover font-medium transition-colors"
              >
                Ya tengo cuenta — Iniciar sesión
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Correo registrado</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="usuario@ecovision.co"
                    className={`${INPUT_CLASS} pl-10 pr-3.5`}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
              >
                <KeyRound className="w-4 h-4" /> Generar enlace temporal (15 min)
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs text-primary hover:text-emerald-hover font-medium transition-colors"
              >
                Volver al login
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Token de recuperación</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className={`${INPUT_CLASS} px-3.5 font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nueva contraseña</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`${INPUT_CLASS} px-3.5`}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold shadow-md shadow-emerald/25 transition-all"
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
