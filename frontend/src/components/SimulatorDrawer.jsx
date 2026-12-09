import React, { useEffect, useState } from "react";
import { Activity, BatteryWarning, Flame, PawPrint, Play, Pause, Radio, Send, Volume2, X } from "lucide-react";
import { apiRequest } from "../api/client";
import { useTerritory } from "../context/TerritoryContext";

export default function SimulatorDrawer({ open, onClose }) {
  const { busStatus, refreshMeta, selectedDepto, pushToast } = useTerritory();
  const [sensores, setSensores] = useState([]);
  const [codigoSensor, setCodigoSensor] = useState("");
  const [valor, setValor] = useState("28.5");
  const [intervalSec, setIntervalSec] = useState(busStatus.interval_seconds || 15);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiRequest(`/api/v1/sensores${selectedDepto ? `?id_departamento=${selectedDepto.id_departamento}` : ""}`)
      .then((list) => {
        setSensores(list);
        if (list.length && !codigoSensor) setCodigoSensor(list[0].codigo_sensor);
      })
      .catch(() => {});
  }, [open, selectedDepto?.id_departamento]);

  if (!open) return null;

  const toggleSimulator = async () => {
    setBusy(true);
    try {
      await apiRequest("/api/v1/telemetry/simulator/config", {
        method: "POST",
        body: { running: !busStatus.simulator_running, interval_seconds: Number(intervalSec) },
      });
      await refreshMeta(selectedDepto?.id_departamento);
      pushToast(
        "Simulador IoT",
        !busStatus.simulator_running ? "Emisión automática reanudada" : "Emisión automática pausada",
        "success"
      );
    } catch (e) {
      pushToast("Error", e.message, "critical");
    } finally {
      setBusy(false);
    }
  };

  const updateInterval = async (sec) => {
    setIntervalSec(sec);
    try {
      await apiRequest("/api/v1/telemetry/simulator/config", {
        method: "POST",
        body: { interval_seconds: Number(sec) },
      });
      await refreshMeta(selectedDepto?.id_departamento);
    } catch (e) {
      pushToast("Error", e.message, "critical");
    }
  };

  const runScenario = async (escenario, label) => {
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/telemetry/simulator/scenario", {
        method: "POST",
        body: { escenario },
      });
      pushToast(
        `Escenario ejecutado: ${label}`,
        res.es_anomalia_ia
          ? `Anomalía IA confirmada (score=${res.puntaje_anomalia}, ${res.ia_latency_ms}ms)`
          : "Evento procesado por el pipeline MQTT / Node-RED",
        res.es_anomalia_ia ? "critical" : "success"
      );
      await refreshMeta(selectedDepto?.id_departamento);
    } catch (e) {
      pushToast("Error", e.message, "critical");
    } finally {
      setBusy(false);
    }
  };

  const injectManual = async (e) => {
    e.preventDefault();
    if (!codigoSensor) return;
    setBusy(true);
    try {
      const res = await apiRequest("/api/v1/telemetry/simulator/inject", {
        method: "POST",
        body: { codigo_sensor: codigoSensor, valor: parseFloat(valor) },
      });
      pushToast(
        "Telemetría inyectada",
        `${res.codigo_sensor}: ${res.valor} | IA Anomalía: ${res.es_anomalia_ia ? "SÍ" : "NO"} (${res.ia_latency_ms}ms)`,
        res.es_anomalia_ia ? "warning" : "success"
      );
      await refreshMeta(selectedDepto?.id_departamento);
    } catch (err) {
      pushToast("Error", err.message, "critical");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-border-subtle flex flex-col">
        <div className="px-5 py-4 bg-primary text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-mint-soft" />
            <div>
              <h3 className="font-display font-bold text-base">Consola Simulador IoT</h3>
              <p className="text-xs text-mint-soft">Python → MQTT → Node-RED → FastAPI IA</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Control Automático */}
          <div className="p-4 rounded-xl bg-surface border border-border-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-on-surface">Emisión Automática</span>
              <button
                disabled={busy}
                onClick={toggleSimulator}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  busStatus.simulator_running
                    ? "bg-warning-container text-warning hover:bg-amber-200"
                    : "bg-normal-container text-primary hover:bg-emerald-200"
                }`}
              >
                {busStatus.simulator_running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {busStatus.simulator_running ? "Pausar" : "Reanudar"}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-on-surface-muted">Intervalo:</span>
              {[5, 15, 30].map((sec) => (
                <button
                  key={sec}
                  onClick={() => updateInterval(sec)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border ${
                    Number(intervalSec) === sec
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-slate-600 border-border-subtle hover:bg-slate-100"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          {/* Escenarios Rápidos (HU21, HU22) */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-on-surface-muted">
              Escenarios Preconfigurados (1 Clic)
            </h4>
            <button
              disabled={busy}
              onClick={() => runScenario("motosierra", "Ruido Motosierra 86.4 dBA")}
              className="w-full flex items-center gap-3 p-3 rounded-xl border border-critical/30 bg-critical-container/50 hover:bg-critical-container text-left transition"
            >
              <Volume2 className="w-5 h-5 text-critical shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-900">Simular Ruido Motosierra (86.4 dBA)</p>
                <p className="text-xs text-red-700">Dispara alerta crítica IA + Regla bioacústica</p>
              </div>
            </button>

            <button
              disabled={busy}
              onClick={() => runScenario("pico_termico", "Pico Térmico 43.2 °C")}
              className="w-full flex items-center gap-3 p-3 rounded-xl border border-warning/30 bg-warning-container/60 hover:bg-warning-container text-left transition"
            >
              <Flame className="w-5 h-5 text-warning shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-900">Simular Pico Térmico (43.2 °C)</p>
                <p className="text-xs text-amber-800">Anomalía microclimática en Bosque Seco La Tatacoa</p>
              </div>
            </button>

            <button
              disabled={busy}
              onClick={() => runScenario("avistamiento_ocelote", "Avistamiento Ocelote")}
              className="w-full flex items-center gap-3 p-3 rounded-xl border border-emerald/30 bg-normal-container/70 hover:bg-normal-container text-left transition"
            >
              <PawPrint className="w-5 h-5 text-primary shrink-0" />
              <div>
                <p className="text-sm font-semibold text-primary">Simular Avistamiento Ocelote (97.4% IA)</p>
                <p className="text-xs text-emerald-hover">Registra captura de cámara trampa para validación</p>
              </div>
            </button>

            <button
              disabled={busy}
              onClick={() => runScenario("bateria_baja", "Caída Batería Solar 11%")}
              className="w-full flex items-center gap-3 p-3 rounded-xl border border-border-subtle bg-slate-50 hover:bg-slate-100 text-left transition"
            >
              <BatteryWarning className="w-5 h-5 text-warning shrink-0" />
              <div>
                <p className="text-sm font-semibold text-on-surface">Simular Caída Batería Solar (11%)</p>
                <p className="text-xs text-on-surface-muted">Refleja estado de advertencia en Mapa y Dispositivos</p>
              </div>
            </button>
          </div>

          {/* Inyección Manual (HU20) */}
          <form onSubmit={injectManual} className="p-4 rounded-xl border border-border-subtle space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <h4 className="text-sm font-semibold text-on-surface">Inyección Manual por Sensor</h4>
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface-muted mb-1">Sensor</label>
              <select
                value={codigoSensor}
                onChange={(e) => setCodigoSensor(e.target.value)}
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm font-mono"
              >
                {sensores.map((s) => (
                  <option key={s.id_sensor} value={s.codigo_sensor}>
                    {s.codigo_sensor} — {s.tipo_sensor} ({s.unidad_medida})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface-muted mb-1">Valor a inyectar</label>
              <input
                type="number"
                step="0.1"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                required
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-emerald-hover transition"
            >
              <Send className="w-4 h-4" /> Publicar Trama al Pipeline
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
