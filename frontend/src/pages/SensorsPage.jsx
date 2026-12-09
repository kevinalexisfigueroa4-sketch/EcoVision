import React, { useEffect, useState } from "react";
import { AlertTriangle, Plus, Thermometer, X } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";

const SENSOR_TYPES = [
  { value: "Temperatura", unit: "°C", min: 15, max: 35 },
  { value: "Humedad_Relativa", unit: "%HR", min: 40, max: 90 },
  { value: "Bioacustica", unit: "dBA", min: 28, max: 68 },
  { value: "Camara_Trampa", unit: "eventos", min: 0, max: 20 },
  { value: "Radiacion_PAR", unit: "umol/m2/s", min: 150, max: 1800 },
  { value: "Humedad_Suelo", unit: "%", min: 25, max: 85 },
];

export default function SensorsPage() {
  const { user } = useAuth();
  const { selectedDepto, pushToast, lastWsEvent } = useTerritory();
  const [sensores, setSensores] = useState([]);
  const [dispositivos, setDispositivos] = useState([]);
  const [filterDisp, setFilterDisp] = useState("");
  const [filterTipo, setFilterTipo] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id_dispositivo: "",
    codigo_sensor: "",
    tipo_sensor: "Temperatura",
    rango_min_normal: 15,
    rango_max_normal: 35,
  });

  const load = () => {
    if (!selectedDepto) return;
    const qs = new URLSearchParams({ id_departamento: selectedDepto.id_departamento });
    if (filterDisp) qs.set("id_dispositivo", filterDisp);
    if (filterTipo) qs.set("tipo_sensor", filterTipo);
    apiRequest(`/api/v1/sensores?${qs.toString()}`).then(setSensores).catch(() => {});
    apiRequest(`/api/v1/dispositivos?id_departamento=${selectedDepto.id_departamento}`)
      .then((d) => {
        setDispositivos(d);
        if (d.length && !form.id_dispositivo) setForm((p) => ({ ...p, id_dispositivo: d[0].id_dispositivo }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [selectedDepto?.id_departamento, filterDisp, filterTipo]);

  useEffect(() => {
    if (lastWsEvent?.type === "measurement") load();
  }, [lastWsEvent?.receivedAt]);

  const handleToggle = async (id) => {
    try {
      await apiRequest(`/api/v1/sensores/${id}/toggle`, { method: "PATCH" });
      load();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (Number(form.rango_min_normal) >= Number(form.rango_max_normal)) {
      pushToast("Validación", "El rango mínimo debe ser menor al rango máximo", "warning");
      return;
    }
    try {
      await apiRequest("/api/v1/sensores", {
        method: "POST",
        body: {
          ...form,
          id_dispositivo: Number(form.id_dispositivo),
          rango_min_normal: Number(form.rango_min_normal),
          rango_max_normal: Number(form.rango_max_normal),
        },
      });
      pushToast("Sensor asociado", `Sensor ${form.codigo_sensor} creado correctamente`, "success");
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface">Módulo de Sensores</h2>
          <p className="text-xs text-on-surface-muted">
            Variables bióticas y microclimáticas con líneas base ecológicas y estado IA en vivo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterDisp}
            onChange={(e) => setFilterDisp(e.target.value)}
            className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-xs"
          >
            <option value="">Todos los dispositivos</option>
            {dispositivos.map((d) => (
              <option key={d.id_dispositivo} value={d.id_dispositivo}>
                {d.codigo_nodo}
              </option>
            ))}
          </select>
          <select
            value={filterTipo}
            onChange={(e) => setFilterTipo(e.target.value)}
            className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-xs"
          >
            <option value="">Todos los tipos</option>
            {SENSOR_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.value}
              </option>
            ))}
          </select>
          {user?.rol === "Administrador" && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover"
            >
              <Plus className="w-4 h-4" /> Asociar Sensor
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-xs overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Código Sensor</th>
              <th className="px-4 py-3">Dispositivo Padre</th>
              <th className="px-4 py-3">Tipo / Unidad</th>
              <th className="px-4 py-3">Rango Normal</th>
              <th className="px-4 py-3">Última Lectura</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sensores.map((s) => (
              <tr key={s.id_sensor} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono font-bold text-primary">{s.codigo_sensor}</td>
                <td className="px-4 py-3">
                  <span className="font-mono font-semibold">{s.codigo_nodo}</span>
                  <p className="text-[11px] text-on-surface-muted">{s.dispositivo_nombre}</p>
                </td>
                <td className="px-4 py-3">
                  {s.tipo_sensor} <span className="text-on-surface-muted">({s.unidad_medida})</span>
                </td>
                <td className="px-4 py-3 font-mono">
                  {s.rango_min_normal} – {s.rango_max_normal} {s.unidad_medida}
                </td>
                <td className="px-4 py-3">
                  {s.ultima_lectura !== null ? (
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm">
                        {s.ultima_lectura} {s.unidad_medida}
                      </span>
                      {s.ultima_es_anomalia_ia && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-critical-container text-critical text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Anomalía IA
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400">Sin datos</span>
                  )}
                  {s.ultima_fecha_utc && (
                    <p className="text-[10px] font-mono text-slate-400">
                      {new Date(s.ultima_fecha_utc).toLocaleTimeString()}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  {user?.rol === "Administrador" ? (
                    <button
                      onClick={() => handleToggle(s.id_sensor)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                        s.activo ? "bg-mint-pill text-primary" : "bg-inactive-container text-inactive"
                      }`}
                    >
                      {s.activo ? "Activo" : "Inactivo"}
                    </button>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        s.activo ? "bg-mint-pill text-primary" : "bg-inactive-container text-inactive"
                      }`}
                    >
                      {s.activo ? "Activo" : "Inactivo"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-border-subtle overflow-hidden">
            <div className="px-5 py-3.5 bg-primary text-white flex items-center justify-between">
              <span className="font-display font-bold flex items-center gap-2">
                <Thermometer className="w-4 h-4" /> Asociar Nuevo Sensor
              </span>
              <button onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="font-semibold block mb-1">Dispositivo Padre</label>
                <select
                  required
                  value={form.id_dispositivo}
                  onChange={(e) => setForm({ ...form, id_dispositivo: e.target.value })}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2"
                >
                  {dispositivos.map((d) => (
                    <option key={d.id_dispositivo} value={d.id_dispositivo}>
                      {d.codigo_nodo} — {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Código Sensor (único)</label>
                <input
                  required
                  placeholder="SN-TEMP-99"
                  value={form.codigo_sensor}
                  onChange={(e) => setForm({ ...form, codigo_sensor: e.target.value })}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Tipo de Sensor</label>
                <select
                  value={form.tipo_sensor}
                  onChange={(e) => {
                    const meta = SENSOR_TYPES.find((t) => t.value === e.target.value);
                    setForm({
                      ...form,
                      tipo_sensor: e.target.value,
                      rango_min_normal: meta?.min ?? 0,
                      rango_max_normal: meta?.max ?? 100,
                    });
                  }}
                  className="w-full rounded-lg border border-border-subtle px-3 py-2"
                >
                  {SENSOR_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.value} ({t.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Rango Mínimo</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={form.rango_min_normal}
                    onChange={(e) => setForm({ ...form, rango_min_normal: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Rango Máximo</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={form.rango_max_normal}
                    onChange={(e) => setForm({ ...form, rango_max_normal: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-white font-semibold">
                  Guardar Sensor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
