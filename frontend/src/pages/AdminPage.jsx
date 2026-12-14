import React, { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";

export default function AdminPage() {
  const { user } = useAuth();
  const { pushToast } = useTerritory();
  const isAdmin = user?.rol === "Administrador";

  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [auditoria, setAuditoria] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [pwdForm, setPwdForm] = useState({ password_actual: "", nueva_password: "" });

  const loadAdmin = () => {
    if (!isAdmin) return;
    apiRequest("/api/v1/admin/usuarios").then(setUsuarios).catch(() => {});
    apiRequest("/api/v1/admin/roles").then(setRoles).catch(() => {});
    apiRequest("/api/v1/admin/auditoria?limit=40").then(setAuditoria).catch(() => {});
    apiRequest("/api/v1/admin/kpis").then(setKpis).catch(() => {});
  };

  useEffect(() => {
    loadAdmin();
  }, [isAdmin]);

  const updateUser = async (id, patch) => {
    try {
      await apiRequest(`/api/v1/admin/usuarios/${id}`, { method: "PATCH", body: patch });
      pushToast("Usuario actualizado", "Cambios guardados en MySQL y registrados en auditoría", "success");
      loadAdmin();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleChangePwd = async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/auth/change-password", { method: "PUT", body: pwdForm });
      pushToast("Contraseña actualizada", "Sus credenciales han sido actualizadas", "success");
      setPwdForm({ password_actual: "", nueva_password: "" });
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-2xl text-on-surface">
          {isAdmin ? "Administración, RBAC y Auditoría" : "Mi Perfil y Seguridad"}
        </h2>
        <p className="text-xs text-on-surface-muted">
          Sesión activa: {user?.nombre_completo} ({user?.correo}) · Rol: <strong>{user?.rol}</strong>
        </p>
      </div>

      {/* KPIs Ejecutivos (HU64) */}
      {isAdmin && kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-border-subtle">
            <p className="text-xs text-on-surface-muted">Total Mediciones</p>
            <p className="text-2xl font-display font-bold text-primary mt-1">{kpis.total_mediciones}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-border-subtle">
            <p className="text-xs text-on-surface-muted">Anomalías IA Detectadas</p>
            <p className="text-2xl font-display font-bold text-critical mt-1">{kpis.anomalias_ia_detectadas}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-border-subtle">
            <p className="text-xs text-on-surface-muted">Alertas Resueltas</p>
            <p className="text-2xl font-display font-bold text-emerald mt-1">{kpis.alertas_resueltas}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-border-subtle">
            <p className="text-xs text-on-surface-muted">Usuarios Registrados</p>
            <p className="text-2xl font-display font-bold text-on-surface mt-1">{kpis.total_usuarios}</p>
          </div>
        </div>
      )}

      {/* Gestión de Usuarios RBAC (HU57, HU58) */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border-subtle flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <h3 className="font-display font-bold text-sm">Gestión de Usuarios y Roles (RBAC)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Nombre</th>
                  <th className="px-4 py-2.5">Correo</th>
                  <th className="px-4 py-2.5">Rol</th>
                  <th className="px-4 py-2.5">Ley 1581</th>
                  <th className="px-4 py-2.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usuarios.map((u) => (
                  <tr key={u.id_usuario}>
                    <td className="px-4 py-2.5 font-semibold">{u.nombre_completo}</td>
                    <td className="px-4 py-2.5 font-mono">{u.correo}</td>
                    <td className="px-4 py-2.5">
                      <select
                        value={u.id_rol}
                        onChange={(e) => updateUser(u.id_usuario, { id_rol: Number(e.target.value) })}
                        className="rounded-lg border border-border-subtle px-2 py-1 text-xs"
                      >
                        {roles.map((r) => (
                          <option key={r.id_rol} value={r.id_rol}>
                            {r.nombre}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-emerald">
                      {u.acepto_terminos ? "Aceptado" : "Pendiente"}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => updateUser(u.id_usuario, { activo: !u.activo })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          u.activo ? "bg-mint-pill text-primary" : "bg-critical-container text-critical"
                        }`}
                      >
                        {u.activo ? "Activo" : "Inactivo"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cambio de Contraseña (HU08) */}
      <form onSubmit={handleChangePwd} className="bg-white rounded-2xl p-5 border border-border-subtle max-w-md space-y-3 text-xs">
        <h3 className="font-display font-bold text-sm flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-primary" /> Actualizar mi Contraseña
        </h3>
        <div>
          <label className="font-semibold block mb-1">Contraseña actual</label>
          <input
            type="password"
            required
            value={pwdForm.password_actual}
            onChange={(e) => setPwdForm({ ...pwdForm, password_actual: e.target.value })}
            className="w-full rounded-lg border border-border-subtle px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">
            Nueva contraseña (mín. 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial)
          </label>
          <input
            type="password"
            required
            value={pwdForm.nueva_password}
            onChange={(e) => setPwdForm({ ...pwdForm, nueva_password: e.target.value })}
            className="w-full rounded-lg border border-border-subtle px-3 py-2"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-emerald-hover">
          Guardar Contraseña
        </button>
      </form>

      {/* Bitácora de Auditoría Inmutable (HU63) */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border-subtle flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <h3 className="font-display font-bold text-sm">Bitácora de Auditoría Inmutable (UTC)</h3>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Fecha UTC</th>
                  <th className="px-4 py-2.5">Usuario</th>
                  <th className="px-4 py-2.5">Acción</th>
                  <th className="px-4 py-2.5">Entidad</th>
                  <th className="px-4 py-2.5">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditoria.map((a) => (
                  <tr key={a.id_auditoria}>
                    <td className="px-4 py-2 font-mono text-[11px]">{new Date(a.fecha_hora_utc).toLocaleString()}</td>
                    <td className="px-4 py-2 font-medium">{a.usuario}</td>
                    <td className="px-4 py-2 font-mono font-semibold text-primary">{a.accion}</td>
                    <td className="px-4 py-2">{a.entidad_afectada}</td>
                    <td className="px-4 py-2 font-mono text-[11px] text-on-surface-muted max-w-xs truncate">
                      {a.detalle_json || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
