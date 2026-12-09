import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, FileText, Leaf, PawPrint } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTerritory } from "../context/TerritoryContext";

const SERIES_COLORS = ["#065F46", "#2563EB", "#D97706", "#7C3AED"];

export default function MeasurementsPage() {
  const { user } = useAuth();
  const { selectedDepto, pushToast, lastWsEvent } = useTerritory();
  const [sensores, setSensores] = useState([]);
  const [selectedSensors, setSelectedSensors] = useState([]);
  const [rangoHoras, setRangoHoras] = useState(24);
  const [soloAnomalias, setSoloAnomalias] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [seriesMeta, setSeriesMeta] = useState([]);
  const [mediciones, setMediciones] = useState({ total: 0, items: [] });
  const [indices, setIndices] = useState(null);
  const [bioticos, setBioticos] = useState([]);
  const [especies, setEspecies] = useState([]);
  const [tab, setTab] = useState("series"); // series | bioticos

  const loadBase = () => {
    if (!selectedDepto) return;
    const dId = selectedDepto.id_departamento;
    apiRequest(`/api/v1/sensores?id_departamento=${dId}`)
      .then((list) => {
        setSensores(list);
        if (list.length && selectedSensors.length === 0) {
          setSelectedSensors(list.slice(0, 2).map((s) => s.id_sensor));
        }
      })
      .catch(() => {});
    apiRequest(`/api/v1/mediciones/biodiversidad/indices?id_departamento=${dId}`).then(setIndices).catch(() => {});
    apiRequest(`/api/v1/mediciones/bioticos?id_departamento=${dId}`).then(setBioticos).catch(() => {});
    apiRequest(`/api/v1/mediciones/especies`).then(setEspecies).catch(() => {});
  };

  const loadMediciones = () => {
    if (!selectedDepto) return;
    const qs = new URLSearchParams({
      id_departamento: selectedDepto.id_departamento,
      rango_horas: rangoHoras,
      page_size: 40,
    });
    if (soloAnomalias) qs.set("solo_anomalias", "true");
    apiRequest(`/api/v1/mediciones?${qs.toString()}`).then(setMediciones).catch(() => {});
  };

  const loadCompare = () => {
    if (!selectedSensors.length) {
      setChartData([]);
      setSeriesMeta([]);
      return;
    }
    apiRequest(`/api/v1/mediciones/comparar?sensor_ids=${selectedSensors.join(",")}&rango_horas=${rangoHoras}`)
      .then((res) => {
        setSeriesMeta(res.series || []);
        const byTime = new Map();
        (res.series || []).forEach((ser) => {
          ser.puntos.forEach((p) => {
            const label = new Date(p.fecha_hora_utc).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const key = p.fecha_hora_utc.slice(0, 16);
            if (!byTime.has(key)) byTime.set(key, { time: label, _raw: key });
            const row = byTime.get(key);
            row[ser.codigo_sensor] = p.valor;
            if (p.es_anomalia_ia) row[`${ser.codigo_sensor}_anom`] = true;
          });
        });
        const sorted = Array.from(byTime.values()).sort((a, b) => a._raw.localeCompare(b._raw));
        setChartData(sorted);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setSelectedSensors([]);
    loadBase();
  }, [selectedDepto?.id_departamento]);

  useEffect(() => {
    loadMediciones();
  }, [selectedDepto?.id_departamento, rangoHoras, soloAnomalias]);

  useEffect(() => {
    loadCompare();
  }, [selectedSensors.join(","), rangoHoras]);

  useEffect(() => {
    if (lastWsEvent) {
      loadMediciones();
      loadCompare();
      if (lastWsEvent.type === "biotic_sighting") loadBase();
    }
  }, [lastWsEvent?.receivedAt]);

  const toggleSensorSelect = (id) => {
    setSelectedSensors((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        pushToast("Límite", "Puede superponer hasta 4 sensores simultáneamente", "warning");
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleExport = async (fmt) => {
    try {
      const qs = new URLSearchParams({ id_departamento: selectedDepto.id_departamento, rango_horas: rangoHoras });
      const res = await apiRequest(`/api/v1/mediciones/export/${fmt}?${qs.toString()}`, { rawResponse: true });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fmt === "csv" ? "ecovision_mediciones.csv" : "ecovision_reporte_biodiversidad.pdf";
      a.click();
      URL.revokeObjectURL(url);
      pushToast("Exportación lista", `Archivo ${fmt.toUpperCase()} descargado`, "success");
    } catch (err) {
      pushToast("Error de exportación", err.message, "critical");
    }
  };

  const handleValidateBiotic = async (idRegistro, estado, idEspecie) => {
    try {
      await apiRequest(`/api/v1/mediciones/bioticos/${idRegistro}/validar`, {
        method: "PATCH",
        body: { estado_validacion: estado, id_especie: idEspecie ? Number(idEspecie) : undefined },
      });
      pushToast("Registro biótico actualizado", `Estado cambiado a ${estado}`, "success");
      loadBase();
    } catch (err) {
      pushToast("Error", err.message, "critical");
    }
  };

  const canExportOrValidate = user?.rol === "Administrador" || user?.rol === "Biologo";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface">Mediciones y Analítica de Biodiversidad</h2>
          <p className="text-xs text-on-surface-muted">
            Series temporales en vivo, detección de anomalías IA, Índice de Shannon-Wiener y avistamientos bióticos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[1, 24, 168, 720].map((h) => (
            <button
              key={h}
              onClick={() => setRangoHoras(h)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                rangoHoras === h ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-border-subtle"
              }`}
            >
              {h === 1 ? "1h" : h === 24 ? "24h" : h === 168 ? "7d" : "30d"}
            </button>
          ))}
          {canExportOrValidate && (
            <>
              <button
                onClick={() => handleExport("csv")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-border-subtle text-xs font-semibold text-primary hover:bg-normal-container"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                onClick={() => handleExport("pdf")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-emerald-hover"
              >
                <FileText className="w-3.5 h-3.5" /> Reporte PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tarjetas Índice de Shannon-Wiener (RF-21 / HU47) */}
      {indices && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-border-subtle">
            <p className="text-xs text-on-surface-muted font-medium">Índice de Shannon-Wiener (H')</p>
            <p className="text-2xl font-display font-bold text-primary mt-1">{indices.indice_shannon_h}</p>
            <p className="text-[11px] text-emerald-hover font-medium mt-0.5">{indices.interpretacion}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-border-subtle">
            <p className="text-xs text-on-surface-muted font-medium">Riqueza de Especies (S)</p>
            <p className="text-2xl font-display font-bold text-on-surface mt-1">{indices.riqueza_especies_s}</p>
            <p className="text-[11px] text-on-surface-muted mt-0.5">Especies distintas registradas</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-border-subtle">
            <p className="text-xs text-on-surface-muted font-medium">Abundancia Total (N)</p>
            <p className="text-2xl font-display font-bold text-on-surface mt-1">{indices.abundancia_total_n}</p>
            <p className="text-[11px] text-on-surface-muted mt-0.5">Avistamientos bióticos válidos</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-border-subtle">
            <p className="text-xs text-on-surface-muted font-medium">Equitatividad de Pielou (J')</p>
            <p className="text-2xl font-display font-bold text-on-surface mt-1">{indices.equitatividad_pielou_j}</p>
            <p className="text-[11px] text-on-surface-muted mt-0.5">Balance de distribución comunitaria</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border-subtle">
        <button
          onClick={() => setTab("series")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition ${
            tab === "series" ? "border-primary text-primary" : "border-transparent text-on-surface-muted"
          }`}
        >
          Series Temporales e Historial ({mediciones.total})
        </button>
        <button
          onClick={() => setTab("bioticos")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition ${
            tab === "bioticos" ? "border-primary text-primary" : "border-transparent text-on-surface-muted"
          }`}
        >
          <PawPrint className="w-3.5 h-3.5" /> Registros Bióticos / Fauna ({bioticos.length})
        </button>
      </div>

      {tab === "series" && (
        <div className="space-y-5">
          {/* Selector múltiple hasta 4 sensores (HU44) */}
          <div className="bg-white rounded-2xl p-5 border border-border-subtle space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm text-on-surface">
                  Gráfica Comparativa en Vivo (puntos rojos = Anomalía IA)
                </h3>
                <p className="text-[11px] text-on-surface-muted">Seleccione hasta 4 sensores para superponer gradientes</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sensores.slice(0, 10).map((s) => {
                  const active = selectedSensors.includes(s.id_sensor);
                  return (
                    <button
                      key={s.id_sensor}
                      onClick={() => toggleSensorSelect(s.id_sensor)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold border transition ${
                        active
                          ? "bg-primary text-white border-primary"
                          : "bg-surface text-slate-600 border-border-subtle hover:bg-slate-100"
                      }`}
                    >
                      {s.codigo_sensor}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {seriesMeta.map((ser, idx) => (
                    <Line
                      key={ser.codigo_sensor}
                      type="monotone"
                      dataKey={ser.codigo_sensor}
                      name={`${ser.codigo_sensor} (${ser.unidad_medida})`}
                      stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      strokeWidth={2}
                      dot={(props) => {
                        const isAnom = props.payload?.[`${ser.codigo_sensor}_anom`];
                        if (!isAnom) return <circle key={props.key} cx={props.cx} cy={props.cy} r={2.5} fill={SERIES_COLORS[idx % SERIES_COLORS.length]} />;
                        return <circle key={props.key} cx={props.cx} cy={props.cy} r={6} fill="#EF4444" stroke="#fff" strokeWidth={2} />;
                      }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabla historial */}
          <div className="bg-white rounded-2xl border border-border-subtle overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
              <span className="text-xs font-bold text-on-surface">Historial de Mediciones</span>
              <label className="inline-flex items-center gap-2 text-xs text-on-surface-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={soloAnomalias}
                  onChange={(e) => setSoloAnomalias(e.target.checked)}
                  className="rounded text-critical focus:ring-critical"
                />
                Solo Anomalías IA
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5">Fecha UTC</th>
                    <th className="px-4 py-2.5">Nodo / Estrato</th>
                    <th className="px-4 py-2.5">Sensor</th>
                    <th className="px-4 py-2.5">Valor</th>
                    <th className="px-4 py-2.5">IA / Score</th>
                    <th className="px-4 py-2.5">Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mediciones.items.map((m) => (
                    <tr key={m.id_medicion} className={m.es_anomalia_ia ? "bg-critical-container/30" : ""}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{new Date(m.fecha_hora_utc).toLocaleString()}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-mono font-semibold">{m.codigo_nodo}</span>{" "}
                        <span className="text-slate-400">({m.estrato})</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{m.codigo_sensor}</td>
                      <td className="px-4 py-2.5 font-mono font-bold">
                        {m.valor} {m.unidad_medida}
                      </td>
                      <td className="px-4 py-2.5">
                        {m.es_anomalia_ia ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-critical text-white text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Anomalía ({m.puntaje_anomalia})
                          </span>
                        ) : (
                          <span className="text-emerald font-semibold">Normal ({m.puntaje_anomalia})</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-on-surface-muted">{m.origen_flujo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "bioticos" && (
        <div className="bg-white rounded-2xl border border-border-subtle overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface border-b border-border-subtle text-on-surface-muted uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Especie (Científico / Común)</th>
                <th className="px-4 py-3">Grupo / UICN</th>
                <th className="px-4 py-3">Dispositivo / Evidencia</th>
                <th className="px-4 py-3">Confianza IA</th>
                <th className="px-4 py-3">Validación</th>
                {canExportOrValidate && <th className="px-4 py-3 text-right">Acción Biólogo</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bioticos.map((b) => (
                <tr key={b.id_registro} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-[11px]">{new Date(b.fecha_hora_utc).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-on-surface">{b.nombre_comun}</p>
                    <p className="italic text-[11px] text-on-surface-muted">{b.nombre_cientifico}</p>
                  </td>
                  <td className="px-4 py-3">
                    {b.grupo_biologico}{" "}
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold">
                      {b.estado_conservacion}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono font-semibold">{b.codigo_nodo}</span>
                    <p className="text-[11px] text-on-surface-muted">
                      {b.tipo_evidencia} · {b.ruta_archivo}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-primary">{b.confianza_ia_pct}%</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        b.estado_validacion === "Validado"
                          ? "bg-mint-pill text-primary"
                          : b.estado_validacion === "Rechazado"
                          ? "bg-critical-container text-critical"
                          : "bg-warning-container text-warning"
                      }`}
                    >
                      {b.estado_validacion}
                    </span>
                    {b.validado_por && <p className="text-[10px] text-slate-400 mt-0.5">Por: {b.validado_por}</p>}
                  </td>
                  {canExportOrValidate && (
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        onClick={() => handleValidateBiotic(b.id_registro, "Validado", b.id_especie)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-normal-container text-primary font-semibold hover:bg-emerald-200"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Validar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
