import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Battery, Cpu, Eye, Pencil, Plus, Power, PowerOff, Search, X } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";

export default function DevicesPage() {
  const { user } = useAuth();
  const { selectedDepto, pushToast, lastWsEvent } = useTerritory();
  const [devices, setDevices] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({
    codigo_nodo: "",
    nombre: "",
    id_reserva: "",
    estrato: "Sotobosque",
    latitud: 2.5359,
    longitud: -75.5277,
    bateria_pct: 95,
  });

  const miniMapRef = useRef(null);
  const miniMapInstance = useRef(null);
  const miniMarker = useRef(null);

  const load = () => {
    if (!selectedDepto) return;
    const qs = new URLSearchParams({ id_departamento: selectedDepto.id_departamento });
    if (search.trim()) qs.set("q", search.trim());
    apiRequest(`/api/v1/dispositivos?${qs.toString()}`).then(setDevices).catch(() => {});
    apiRequest(`/api/v1/territorio/reservas?id_departamento=${selectedDepto.id_departamento}`)
      .then(setReservas)
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [selectedDepto?.id_departamento, search]);

  useEffect(() => {
    if (lastWsEvent) load();
  }, [lastWsEvent?.receivedAt]);

  // Mini-mapa interactivo para selección GPS (HU27)
  useEffect(() => {
    if (!modalOpen || !miniMapRef.current) return;
    const map = L.map(miniMapRef.current).setView([form.latitud, form.longitud], 8);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
    const m = L.marker([form.latitud, form.longitud]).addTo(map);
    miniMarker.current = m;
    map.on("click", (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      m.setLatLng([lat, lng]);
      setForm((prev) => ({ ...prev, latitud: lat, longitud: lng }));
    });
    miniMapInstance.current = map;
    return () => {
      map.remove();
      miniMapInstance.current = null;
    };
  }, [modalOpen]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      codigo_nodo: "",
      nombre: "",
      id_reserva: "",
      estrato: "Sotobosque",
      latitud: selectedDepto?.latitud_centro || 2.5359,
      longitud: selectedDepto?.longitud_centro || -75.5277,
      bateria_pct: 95,
    });
    setModalOpen(true);
  };

  const openEditModal = (d) => {
    setEditingId(d.id_dispositivo);
    setForm({
      codigo_nodo: d.codigo_nodo,
      nombre: d.nombre,
      id_reserva: d.id_reserva ? String(d.id_reserva) : "",
      estrato: d.estrato,
      latitud: d.latitud,
      longitud: d.longitud,
      bateria_pct: d.bateria_pct,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/api/v1/dispositivos/${editingId}`, {
          method: "PUT",
          body: {
            nombre: form.nombre,
            id_reserva: form.id_reserva ? Number(form.id_reserva) : null,
            estrato: form.estrato,
            latitud: Number(form.latitud),
            longitud: Number(form.longitud),
            bateria_pct: Number(form.bateria_pct),
          },
        });
        pushToast("Dispositivo actualizado", `Cambios guardados en ${form.codigo_nodo}`, "success");
      } else {
        await apiRequest("/api/v1/dispositivos", {
          method: "POST",
          body: {
            ...form,
            id_departamento: selectedDepto.id_departamento,
            id_reserva: form.id_reserva ? Number(form.id_reserva) : null,
            latitud: Number(form.latitud),
            longitud: Number(form.longitud),
            bateria_pct: Number(form.bateria_pct),
          },
        });
        pushToast("Dispositivo creado", `Nodo ${form.codigo_nodo} registrado en ${selectedDepto.nombre}`, "success");
      }
      setModalOpen(false);
      setEditingId(null);
      load();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleReactivate = async (id, code) => {
    try {
      await apiRequest(`/api/v1/dispositivos/${id}`, {
        method: "PUT",
        body: { estado_conexion: "En linea" },
      });
      pushToast("Dispositivo reactivado", `${code} volvió a estado En linea`, "success");
      load();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const handleDeactivate = async (id, code) => {
    if (!window.confirm(`¿Dar de baja lógica al dispositivo ${code}? (El historial científico se conservará)`)) return;
    try {
      await apiRequest(`/api/v1/dispositivos/${id}`, { method: "DELETE" });
      pushToast("Baja lógica aplicada", `Dispositivo ${code} marcado como Inactivo`, "info");
      load();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const openDetail = async (id) => {
    try {
      const d = await apiRequest(`/api/v1/dispositivos/${id}`);
      setDetail(d);
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface">Módulo de Dispositivos</h2>
          <p className="text-xs text-on-surface-muted">
            Estaciones virtuales georreferenciadas en {selectedDepto?.nombre || "Huila"}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar código o nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border-subtle bg-white w-56"
            />
          </div>
          {user?.rol === "Administrador" && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-emerald-hover"
            >
              <Plus className="w-4 h-4" /> Nuevo Dispositivo
            </button>
          )}
        </div>
      </div>

      {/* Tabla de dispositivos */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-xs overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Código Nodo</th>
              <th className="px-4 py-3">Estación / Reserva</th>
              <th className="px-4 py-3">Estrato</th>
              <th className="px-4 py-3">Coordenadas GPS</th>
              <th className="px-4 py-3">Batería Solar</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {devices.map((d) => {
              const batColor =
                d.bateria_pct < 10 ? "bg-critical" : d.bateria_pct < 20 ? "bg-amber-500" : "bg-emerald";
              return (
                <tr key={d.id_dispositivo} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-primary">{d.codigo_nodo}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-on-surface">{d.nombre}</p>
                    <p className="text-[11px] text-on-surface-muted">{d.reserva_nombre}</p>
                  </td>
                  <td className="px-4 py-3">{d.estrato}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {d.latitud.toFixed(4)}, {d.longitud.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 w-36">
                    <div className="flex items-center gap-2">
                      <Battery className="w-3.5 h-3.5 text-slate-400" />
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div className={`h-full ${batColor}`} style={{ width: `${d.bateria_pct}%` }} />
                      </div>
                      <span className="font-mono font-semibold">{d.bateria_pct}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        d.estado_conexion === "En linea"
                          ? "bg-mint-pill text-primary"
                          : d.estado_conexion === "Desconectado"
                          ? "bg-warning-container text-warning"
                          : "bg-inactive-container text-inactive"
                      }`}
                    >
                      {d.estado_conexion}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => openDetail(d.id_dispositivo)}
                      className="p-1.5 rounded-lg border border-border-subtle hover:bg-slate-100 text-slate-600"
                      title="Ver detalle y sensores"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {user?.rol === "Administrador" && (
                      <>
                        <button
                          onClick={() => openEditModal(d)}
                          className="p-1.5 rounded-lg border border-border-subtle hover:bg-mint-soft text-primary"
                          title="Editar dispositivo"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {d.estado_conexion === "Inactivo" ? (
                          <button
                            onClick={() => handleReactivate(d.id_dispositivo, d.codigo_nodo)}
                            className="p-1.5 rounded-lg border border-emerald/40 bg-mint-soft/60 hover:bg-mint-soft text-primary"
                            title="Reactivar dispositivo"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleDeactivate(d.id_dispositivo, d.codigo_nodo)}
                            className="p-1.5 rounded-lg border border-critical/30 hover:bg-critical-container text-critical"
                            title="Dar de baja lógica (Apagar)"
                          >
                            <PowerOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
            {!devices.length && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-on-surface-muted">
                  Sin dispositivos registrados en este departamento.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Crear / Editar Dispositivo con Mini-Mapa (HU26, HU27, HU28) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-border-subtle overflow-hidden">
            <div className="px-5 py-3.5 bg-primary text-white flex items-center justify-between">
              <span className="font-display font-bold flex items-center gap-2">
                <Cpu className="w-4 h-4" /> {editingId ? `Editar Estación (${form.codigo_nodo})` : "Registrar Estación Virtual"}
              </span>
              <button onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Código Nodo (único)</label>
                  <input
                    required
                    disabled={Boolean(editingId)}
                    placeholder="HUI-NUE-006"
                    value={form.codigo_nodo}
                    onChange={(e) => setForm({ ...form, codigo_nodo: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 font-mono disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Nombre de Estación</label>
                  <input
                    required
                    placeholder="Estación Bosque Alto"
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Reserva / Zona</label>
                  <select
                    value={form.id_reserva}
                    onChange={(e) => setForm({ ...form, id_reserva: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2"
                  >
                    <option value="">Sin reserva</option>
                    {reservas.map((r) => (
                      <option key={r.id_reserva} value={r.id_reserva}>
                        {r.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Estrato Ecológico</label>
                  <select
                    value={form.estrato}
                    onChange={(e) => setForm({ ...form, estrato: e.target.value })}
                    className="w-full rounded-lg border border-border-subtle px-3 py-2"
                  >
                    {["Dosel", "Sotobosque", "Suelo", "Ribera", "Abierto"].map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">
                  Haga clic en el mini-mapa para elegir coordenadas GPS ({form.latitud}, {form.longitud})
                </label>
                <div ref={miniMapRef} className="h-44 rounded-xl border border-border-subtle overflow-hidden" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-white font-semibold">
                  Guardar Dispositivo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detalle Dispositivo (HU31) */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-border-subtle overflow-hidden">
            <div className="px-5 py-3.5 bg-primary text-white flex items-center justify-between">
              <span className="font-display font-bold">
                {detail.nombre} ({detail.codigo_nodo})
              </span>
              <button onClick={() => setDetail(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-surface">
                  <p className="text-on-surface-muted">Reserva</p>
                  <p className="font-semibold mt-0.5">{detail.reserva_nombre}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface">
                  <p className="text-on-surface-muted">Estrato / Batería</p>
                  <p className="font-semibold mt-0.5">
                    {detail.estrato} · {detail.bateria_pct}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-surface">
                  <p className="text-on-surface-muted">GPS</p>
                  <p className="font-mono font-semibold mt-0.5">
                    {detail.latitud}, {detail.longitud}
                  </p>
                </div>
              </div>
              <h4 className="font-bold text-sm">Sensores Vinculados ({detail.sensores?.length || 0})</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {detail.sensores?.map((s) => {
                  const last = s.recientes?.[s.recientes.length - 1];
                  return (
                    <div key={s.id_sensor} className="p-3.5 rounded-xl border border-border-subtle space-y-1">
                      <div className="flex justify-between">
                        <span className="font-mono font-bold text-primary">{s.codigo_sensor}</span>
                        <span className="text-[11px] text-on-surface-muted">{s.tipo_sensor}</span>
                      </div>
                      <p className="text-lg font-mono font-bold">
                        {last ? `${last.valor} ${s.unidad_medida}` : "Sin lecturas"}
                      </p>
                      <p className="text-[11px] text-on-surface-muted">
                        Rango normal: {s.rango_min_normal} – {s.rango_max_normal} {s.unidad_medida}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
