import React, { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronDown,
  Cpu,
  LogOut,
  MapPin,
  Search,
  Settings,
  Thermometer,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";
import EcoVisionLogo from "./EcoVisionLogo";
import SimulatorDrawer from "./SimulatorDrawer";
import ToastContainer from "./ToastContainer";

export default function Layout() {
  const { user, logout } = useAuth();
  const { departamentos, selectedDepto, setSelectedDepto, busStatus, openAlertsCount } = useTerritory();
  const [deptoOpen, setDeptoOpen] = useState(false);
  const [deptoSearch, setDeptoSearch] = useState("");
  const [simOpen, setSimOpen] = useState(false);
  const navigate = useNavigate();

  const filteredDeptos = useMemo(() => {
    const q = deptoSearch.toLowerCase().trim();
    if (!q) return departamentos;
    return departamentos.filter((d) => d.nombre.toLowerCase().includes(q));
  }, [departamentos, deptoSearch]);

  const navItems = [
    { to: "/mapa", label: "Mapa Ecológico", icon: MapPin },
    { to: "/dispositivos", label: "Dispositivos", icon: Cpu },
    { to: "/sensores", label: "Sensores", icon: Thermometer },
    { to: "/mediciones", label: "Mediciones e IA", icon: Activity },
    { to: "/alertas", label: "Alertas", icon: Bell, badge: openAlertsCount },
    { to: "/admin", label: user?.rol === "Administrador" ? "Administración" : "Mi Perfil", icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Sidebar blanco puro #FFFFFF con ítem activo Menta Suave #D1FAE5 (Manual v1.0) */}
      <aside className="w-64 bg-surface-card border-r border-border-subtle flex flex-col shrink-0">
        <div className="px-4 py-4 border-b border-border-subtle">
          <EcoVisionLogo size={34} subtitle="Monitoreo Biótico IoT" />
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm transition ${
                    isActive
                      ? "bg-mint-soft text-primary font-semibold"
                      : "text-on-surface-muted hover:bg-surface hover:text-on-surface font-medium"
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-full bg-critical text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Estado Node-RED / MQTT (Figura 2 Manual de Marca) */}
        <div className="p-3 border-t border-border-subtle space-y-2.5">
          <div
            className={`px-3 py-2.5 rounded-lg border ${
              busStatus.bus_estado === "ACTIVO"
                ? "bg-mint-soft/70 border-emerald/30"
                : "bg-critical-container border-critical/30"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  busStatus.bus_estado === "ACTIVO" ? "bg-emerald animate-pulse" : "bg-critical"
                }`}
              />
              <span
                className={`text-[11px] font-mono font-semibold ${
                  busStatus.bus_estado === "ACTIVO" ? "text-primary" : "text-critical"
                }`}
              >
                Node-RED / MQTT: {busStatus.bus_estado}
              </span>
            </div>
            <p className="text-[11px] font-mono text-on-surface-muted mt-1 pl-4">
              Tramas: {busStatus.total_ingested || 0}
            </p>
          </div>

          <div className="flex items-center justify-between px-2 py-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">{user?.nombre_completo}</p>
              <p className="text-[11px] text-primary font-medium">{user?.rol}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-on-surface-muted hover:text-critical hover:bg-critical-container/60 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar blanco puro #FFFFFF (Figura 2 Manual de Marca) */}
        <header className="h-16 bg-surface-card border-b border-border-subtle px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="hidden md:block">
            <h2 className="font-sans font-bold text-base text-on-surface tracking-tight">
              EcoVision — <span className="text-primary">Monitoreo Biótico</span>
            </h2>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* Selector Global de 32 Departamentos + Bogotá D.C. */}
            <div className="relative">
              <button
                onClick={() => setDeptoOpen((o) => !o)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border-subtle bg-surface hover:bg-slate-100 transition"
              >
                <MapPin className="w-4 h-4 text-primary" />
                <span className="text-xs font-medium text-on-surface-muted hidden sm:inline">Departamento:</span>
                <span className="text-xs font-semibold text-on-surface">
                  {selectedDepto ? selectedDepto.nombre : "Cargando..."}
                </span>
                {selectedDepto && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      selectedDepto.activo ? "bg-mint-soft text-primary" : "bg-inactive-container text-inactive"
                    }`}
                  >
                    {selectedDepto.activo ? "Activo" : "Próximamente"}
                  </span>
                )}
                <ChevronDown className="w-4 h-4 text-on-surface-muted" />
              </button>

              {deptoOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-border-subtle z-50 overflow-hidden">
                  <div className="p-2.5 border-b border-border-subtle flex items-center gap-2">
                    <Search className="w-4 h-4 text-on-surface-muted" />
                    <input
                      type="text"
                      placeholder="Buscar departamento (33)..."
                      value={deptoSearch}
                      onChange={(e) => setDeptoSearch(e.target.value)}
                      className="w-full text-xs focus:outline-none"
                    />
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {filteredDeptos.map((d) => (
                      <button
                        key={d.id_departamento}
                        onClick={() => {
                          setSelectedDepto(d);
                          setDeptoOpen(false);
                          setDeptoSearch("");
                        }}
                        className={`w-full px-3.5 py-2 flex items-center justify-between text-left text-xs hover:bg-surface ${
                          selectedDepto?.id_departamento === d.id_departamento ? "bg-mint-soft font-semibold" : ""
                        }`}
                      >
                        <span className="text-on-surface">
                          {d.nombre} <span className="font-mono text-[10px] text-on-surface-muted">({d.codigo_dane})</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            d.activo ? "bg-mint-soft text-primary" : "bg-inactive-container text-inactive"
                          }`}
                        >
                          {d.activo ? "Activo" : "Próximamente"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {user?.rol === "Administrador" && (
              <button
                onClick={() => setSimOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald text-white text-xs font-semibold hover:bg-emerald-hover shadow-xs transition"
              >
                <Zap className="w-4 h-4" /> Simulador IoT
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      <SimulatorDrawer open={simOpen} onClose={() => setSimOpen(false)} />
      <ToastContainer />
    </div>
  );
}
