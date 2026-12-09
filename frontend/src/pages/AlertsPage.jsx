import React, { useEffect, useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Clock, Plus, Sliders, X } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";

export default function AlertsPage() {
  const { user } = useAuth();
  const { selectedDepto, pushToast, lastWsEvent, refreshMeta } = useTerritory();
  const [tab, setTab] = useState("bandeja"); // bandeja | reglas
  const [data, setData] = useState({ contadores: { Abierta: 0, "En Atencion": 0, Resuelta: 0, Total: 0 }, items: [] });
  const [filterEstado, setFilterEstado] = useState("");
  const [filterOrigen, setFilterOrigen] = useState("");
  const [activeAlert, setActiveAlert] = useState(null);
  const [nextEstado, setNextEstado] = useState("En Atencion");
  const [nota, setNota] = useState("");

  // Reglas umbral
  const [reglas, setReglas] = useState([]);
  const [sensores, setSensores] = useState([]);
  const [reglaForm, setReglaForm] = useState({ id_sensor: "", operador: ">", valor_limite: 75, severidad: "Critica" });

  const loadAlertas = () => {
    if (!selectedDepto) return;
    const qs = new URLSearchParams({ id_departamento: selectedDepto.id_departamento });
    if (filterEstado) qs.set("estado", filterEstado);
    if (filterOrigen) qs.set("origen", filterOrigen);
    apiRequest(`/api/v1/alertas?${qs.toString()}`).then(setData).catch(() => {});
  };

  const loadReglas = () => {
    if (!selectedDepto) return;
    apiRequest(`/api/v1/alertas/reglas?id_departamento=${selectedDepto.id_departamento}`).then(setReglas).catch(() => {});
    apiRequest(`/api/v1/sensores?id_departamento=${selectedDepto.id_departamento}`)
      .then((list) => {
        setSensores(list);
        if (list.length && !reglaForm.id_sensor) setReglaForm((p) => ({ ...p, id_sensor: list[0].id_sensor }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAlertas();
    loadReglas();
  }, [selectedDepto?.id_departamento, filterEstado, filterOrigen]);

  useEffect(() => {
    if (lastWsEvent?.type === "alert") loadAlertas();
  }, [lastWsEvent?.receivedAt]);

  const handleUpdateAlert = async (e) => {
    e.preventDefault();
    if (nota.trim().length < 10) {
      pushToast("Validación", "La nota técnica debe tener mínimo 10 caracteres (HU55)", "warning");
      return;
    }
    try {
      await apiRequest(`/api/v1/alertas/${activeAlert.id_alerta}/estado`, {
        method: "PATCH",
        body: { estado: nextEstado, nota_resolucion: nota.trim() },
      });
      pushToast("Alerta actualizada", `Estado cambiado a ${nextEstado}`, "success");
      setActiveAlert(null);
      setNota("");
      loadAlertas();
      refreshMeta(selectedDepto?.id_departamento);
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleCreateRegla = async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/alertas/reglas", {
        method: "POST",
        body: {
          ...reglaForm,
          id_sensor: Number(reglaForm.id_sensor),
          valor_limite: Number(reglaForm.valor_limite),
        },
      });
      pushToast("Regla creada", "Nueva regla de umbral activada", "success");
      loadReglas();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const toggleRegla = async (r) => {
    try {
      await apiRequest(`/api/v1/alertas/reglas/${r.id_regla}`, {
        method: "PUT",
        body: { activa: !r.activa },
      });
      loadReglas();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface">Módulo de Alertas e IA</h2>
          <p className="text-xs text-on-surface-muted">
            Gestión del ciclo de vida de incidentes (Abierta → En Atención → Resuelta) y reglas de umbral
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("bandeja")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              tab === "bandeja" ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-border-subtle"
            }`}
          >
            <Bell className="w-4 h-4" /> Bandeja ({data.contadores.Total})
          </button>
          <button
            onClick={() => setTab("reglas")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              tab === "reglas" ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-border-subtle"
            }`}
          >
            <Sliders className="w-4 h-4" /> Reglas de Umbral ({reglas.length})
          </button>
        </div>
      </div>

      {tab === "bandeja" && (
        <>
          {/* Contadores por estado (HU53) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { key: "", label: `Todas (${data.contadores.Total})` },
                { key: "Abierta", label: `Abiertas (${data.contadores.Abierta})` },
                { key: "En Atencion", label: `En Atención (${data.contadores["En Atencion"]})` },
                { key: "Resuelta", label: `Resueltas (${data.contadores.Resuelta})` },
              ].map((s) => (
                <button
                  key={s.key}
                  onClick={() => setFilterEstado(s.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    filterEstado === s.key
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-on-surface-muted border-border-subtle"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <select
              value={filterOrigen}
              onChange={(e) => setFilterOrigen(e.target.value)}
              className="rounded-xl border border-border-subtle bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Todos los orígenes</option>
              <option value="IA_Anomalia">IA Anomalía</option>
              <option value="Regla_Umbral">Regla Umbral</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {data.items.map((a) => (
              <div
                key={a.id_alerta}
                className="bg-white rounded-2xl p-4 border border-border-subtle shadow-xs flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        a.severidad === "Critica"
                          ? "bg-critical text-white"
                          : a.severidad === "Advertencia"
                          ? "bg-warning text-white"
                          : "bg-slate-500 text-white"
                      }`}
                    >
                      {a.severidad}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface border border-border-subtle text-primary">
                      {a.origen === "IA_Anomalia" ? "IA Anomalía" : "Regla Umbral"}
                    </span>
                    <span className="font-mono text-xs font-bold text-on-surface">
                      {a.codigo_nodo} · {a.codigo_sensor} ({a.valor_medicion} {a.unidad_medida})
                    </span>
                  </div>
                  <p className="text-sm text-on-surface font-medium">{a.mensaje}</p>
                  <p className="text-[11px] font-mono text-on-surface-muted">
                    Creada: {new Date(a.creada_en).toLocaleString()}
                    {a.atendida_por ? ` · Responsable: ${a.atendida_por}` : ""}
                  </p>
                  {a.nota_resolucion && (
                    <p className="text-xs text-slate-600 bg-surface px-3 py-1.5 rounded-lg border border-border-subtle mt-1">
                      <strong>Nota técnica:</strong> {a.nota_resolucion}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      a.estado === "Abierta"
                        ? "bg-critical-container text-critical"
                        : a.estado === "En Atencion"
                        ? "bg-warning-container text-warning"
                        : "bg-mint-pill text-primary"
                    }`}
                  >
                    {a.estado}
                  </span>
                  {a.estado !== "Resuelta" && (
                    <button
                      onClick={() => {
                        setActiveAlert(a);
                        setNextEstado(a.estado === "Abierta" ? "En Atencion" : "Resuelta");
                        setNota(a.nota_resolucion || "");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-emerald-hover"
                    >
                      Gestionar
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!data.items.length && (
              <div className="bg-white rounded-2xl p-8 text-center text-xs text-on-surface-muted border border-border-subtle">
                No hay alertas con los filtros seleccionados.
              </div>
            )}
          </div>
        </>
      )}

      {tab === "reglas" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {user?.rol === "Administrador" && (
            <form onSubmit={handleCreateRegla} className="bg-white rounded-2xl p-5 border border-border-subtle space-y-3 text-xs h-fit">
              <h3 className="font-display font-bold text-sm text-on-surface flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" /> Nueva Regla de Umbral
              </h3>
              <div>
                <label className="font-semibold block mb-1">Sensor</label>
                <select
                  value={reglaForm.id_sensor}
                  onChange={(e) => setReglaForm({ ...reglaForm, id_sensor: e.target.value })}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                >
                  {sensores.map((s) => (
                    <option key={s.id_sensor} value={s.id_sensor}>
                      {s.codigo_sensor} ({s.tipo_sensor})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Operador</label>
                  <select
                    value={reglaForm.operador}
                    onChange={(e) => setReglaForm({ ...reglaForm, operador: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                  >
                    <option value=">">&gt; Mayor que</option>
                    <option value="<">&lt; Menor que</option>
                    <option value="!=">!= Distinto de</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Valor Límite</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={reglaForm.valor_limite}
                    onChange={(e) => setReglaForm({ ...reglaForm, valor_limite: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">Severidad</label>
                <select
                  value={reglaForm.severidad}
                  onChange={(e) => setReglaForm({ ...reglaForm, severidad: e.target.value })}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2"
                >
                  <option value="Critica">Crítica</option>
                  <option value="Advertencia">Advertencia</option>
                  <option value="Informativa">Informativa</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-lg bg-primary text-white font-semibold hover:bg-emerald-hover">
                Guardar Regla
              </button>
            </form>
          )}

          <div className={`${user?.rol === "Administrador" ? "lg:col-span-2" : "lg:col-span-3"} bg-white rounded-2xl border border-border-subtle overflow-x-auto`}>
            <table className="w-full text-left text-xs">
              <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Sensor / Nodo</th>
                  <th className="px-4 py-3">Condición</th>
                  <th className="px-4 py-3">Severidad</th>
                  <th className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reglas.map((r) => (
                  <tr key={r.id_regla}>
                    <td className="px-4 py-3 font-mono font-semibold">
                      {r.codigo_sensor} <span className="text-slate-400">({r.codigo_nodo})</span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-primary">
                      valor {r.operador} {r.valor_limite} {r.unidad_medida}
                    </td>
                    <td className="px-4 py-3">{r.severidad}</td>
                    <td className="px-4 py-3">
                      {user?.rol === "Administrador" ? (
                        <button
                          onClick={() => toggleRegla(r)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            r.activa ? "bg-mint-pill text-primary" : "bg-inactive-container text-inactive"
                          }`}
                        >
                          {r.activa ? "Activa" : "Desactivada"}
                        </button>
                      ) : (
                        <span>{r.activa ? "Activa" : "Desactivada"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Gestionar Estado Alerta (HU55) */}
      {activeAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-border-subtle overflow-hidden">
            <div className="px-5 py-3.5 bg-primary text-white flex items-center justify-between">
              <span className="font-display font-bold">Gestionar Alerta #{activeAlert.id_alerta}</span>
              <button onClick={() => setActiveAlert(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateAlert} className="p-5 space-y-4 text-xs">
              <p className="text-slate-700 bg-surface p-3 rounded-xl border border-border-subtle">{activeAlert.mensaje}</p>
              <div>
                <label className="font-semibold block mb-1">Nuevo Estado</label>
                <select
                  value={nextEstado}
                  onChange={(e) => setNextEstado(e.target.value)}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2"
                >
                  <option value="En Atencion">En Atención</option>
                  <option value="Resuelta">Resuelta</option>
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Nota técnica obligatoria (mín. 10 caracteres)</label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Describa la inspección en campo o acción tomada..."
                  className="w-full rounded-lg border border-border-subtle px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveAlert(null)} className="px-4 py-2 rounded-lg border">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-white font-semibold">
                  Confirmar Cambio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
