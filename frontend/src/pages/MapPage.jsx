import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import { ArrowUpRight, Cpu, Layers, Leaf, MapPin, Radio, ShieldAlert, Thermometer } from "lucide-react";
import { apiRequest } from "../api/client";
import { useTerritory } from "../context/TerritoryContext";

const TILE_LAYERS = {
  osm: {
    label: "Estándar",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap",
  },
  topo: {
    label: "Topográfico",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attr: "&copy; OpenTopoMap",
  },
  sat: {
    label: "Satélite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "&copy; Esri",
  },
};

export default function MapPage() {
  const navigate = useNavigate();
  const { selectedDepto, lastWsEvent } = useTerritory();
  const [summary, setSummary] = useState(null);
  const [shannon, setShannon] = useState(null);
  const [tileKey, setTileKey] = useState("osm");
  const [showPolygons, setShowPolygons] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const overlaysRef = useRef(null);

  const loadSummary = () => {
    if (!selectedDepto) return;
    apiRequest(`/api/v1/territorio/mapa-resumen?id_departamento=${selectedDepto.id_departamento}`)
      .then(setSummary)
      .catch(() => {});
    apiRequest(`/api/v1/mediciones/biodiversidad/indices?id_departamento=${selectedDepto.id_departamento}`)
      .then(setShannon)
      .catch(() => {});
  };

  useEffect(() => {
    loadSummary();
  }, [selectedDepto?.id_departamento]);

  useEffect(() => {
    if (lastWsEvent) loadSummary();
  }, [lastWsEvent?.receivedAt]);

  // Inicializar mapa Leaflet
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { zoomControl: true }).setView([2.5359, -75.5277], 8);
    tileLayerRef.current = L.tileLayer(TILE_LAYERS.osm.url, { attribution: TILE_LAYERS.osm.attr }).addTo(map);
    overlaysRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Cambiar capa base (HU15)
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) mapRef.current.removeLayer(tileLayerRef.current);
    const cfg = TILE_LAYERS[tileKey];
    tileLayerRef.current = L.tileLayer(cfg.url, { attribution: cfg.attr }).addTo(mapRef.current);
  }, [tileKey]);

  // Actualizar centro, polígonos y pines
  useEffect(() => {
    if (!mapRef.current || !overlaysRef.current || !summary) return;
    const map = mapRef.current;
    const group = overlaysRef.current;
    group.clearLayers();

    map.setView(
      [summary.departamento.latitud_centro, summary.departamento.longitud_centro],
      summary.departamento.zoom_mapa || 8
    );

    if (showPolygons) {
      summary.reservas.forEach((r) => {
        if (!r.poligono_geojson) return;
        const poly = L.geoJSON(r.poligono_geojson, {
          style: {
            color: "#065F46",
            weight: 2,
            fillColor: "#10B981",
            fillOpacity: 0.18,
          },
        }).bindTooltip(`<b>${r.nombre}</b><br/>${r.tipo_ecosistema} (${r.area_hectareas.toLocaleString()} ha)`);
        group.addLayer(poly);
      });
    }

    summary.dispositivos
      .filter((d) => {
        if (statusFilter === "online") return d.estado_conexion === "En linea";
        if (statusFilter === "anomaly") return d.status_color === "critical";
        if (statusFilter === "low_battery") return d.bateria_pct < 20;
        return true;
      })
      .forEach((d) => {
        const bg =
          d.status_color === "critical"
            ? "#EF4444"
            : d.status_color === "warning"
            ? "#F59E0B"
            : d.status_color === "inactive"
            ? "#64748B"
            : "#10B981";

        const icon = L.divIcon({
          className: "",
          html: `<div class="${
            d.status_color === "critical" ? "marker-pulse" : ""
          }" style="position:relative;width:18px;height:18px;border-radius:9999px;background:${bg};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const lecturasHtml = d.lecturas
          .slice(0, 4)
          .map(
            (l) =>
              `<div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;margin-top:3px;">
                <span>${l.tipo_sensor}</span>
                <strong style="font-family:monospace;color:${l.es_anomalia_ia ? "#DC2626" : "#065F46"}">${
                  l.valor !== null ? `${l.valor} ${l.unidad_medida}` : "—"
                }</strong>
              </div>`
          )
          .join("");

        const popupHtml = `
          <div style="min-width:210px;font-family:Inter,sans-serif;">
            <div style="font-weight:700;font-size:13px;color:#0F172A;">${d.nombre}</div>
            <div style="font-family:monospace;font-size:11px;color:#475569;">${d.codigo_nodo} · ${d.estrato}</div>
            <div style="font-size:11px;color:#065F46;margin-top:2px;">${d.reserva}</div>
            <div style="font-size:11px;margin-top:4px;">Batería solar: <strong>${d.bateria_pct}%</strong> · Estado: <strong>${d.estado_conexion}</strong></div>
            <hr style="margin:6px 0;border-color:#E2E8F0;"/>
            ${lecturasHtml || '<div style="font-size:11px;color:#64748B;">Sin lecturas aún</div>'}
          </div>
        `;

        const marker = L.marker([d.latitud, d.longitud], { icon }).bindPopup(popupHtml);
        group.addLayer(marker);
      });
  }, [summary, showPolygons, statusFilter]);

  const kpis = summary?.kpis || {
    dispositivos_totales: 0,
    dispositivos_en_linea: 0,
    sensores_activos: 0,
    alertas_activas: 0,
    anomalias_ia_activas: 0,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-on-surface">
            Mapa Ecológico — {selectedDepto?.nombre || "Huila"}
          </h2>
          <p className="text-xs text-on-surface-muted">
            Supervisión georreferenciada de reservas naturales, estaciones virtuales y anomalías IA en tiempo real
          </p>
        </div>

        {/* Filtros de marcadores (HU16) */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "Todos" },
            { id: "online", label: "En línea" },
            { id: "anomaly", label: "Anomalía IA" },
            { id: "low_battery", label: "Batería < 20%" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                statusFilter === f.id
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-on-surface-muted border-border-subtle hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPIs Superiores Interactivos (Figura 2 Manual de Marca) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate("/dispositivos")}
          className="group text-left bg-surface-card rounded-xl p-4 border border-border-subtle hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5 relative"
        >
          <div className="w-11 h-11 rounded-lg bg-mint-soft text-primary group-hover:bg-primary group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-on-surface-muted font-medium">Estaciones Activas</p>
            <p className="text-2xl font-mono font-bold text-on-surface">
              {kpis.dispositivos_en_linea}{" "}
              <span className="text-sm font-normal text-on-surface-muted">/ {kpis.dispositivos_totales}</span>
            </p>
            <p className="text-[11px] text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
              Ver dispositivos
            </p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors absolute top-3 right-3" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/sensores")}
          className="group text-left bg-surface-card rounded-xl p-4 border border-border-subtle hover:border-emerald/60 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5 relative"
        >
          <div className="w-11 h-11 rounded-lg bg-mint-soft text-primary group-hover:bg-emerald group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Thermometer className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-on-surface-muted font-medium">Sensores en Línea</p>
            <p className="text-2xl font-mono font-bold text-on-surface">{kpis.sensores_activos}</p>
            <p className="text-[11px] text-emerald-hover font-medium opacity-0 group-hover:opacity-100 transition-opacity">
              Ver sensores
            </p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-emerald transition-colors absolute top-3 right-3" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/alertas")}
          className="group text-left bg-surface-card rounded-xl p-4 border border-border-subtle hover:border-critical/60 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5 relative"
        >
          <div className="w-11 h-11 rounded-lg bg-critical-container text-critical group-hover:bg-critical group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-on-surface-muted font-medium">Anomalías IA Activas</p>
            <p className="text-2xl font-mono font-bold text-critical">
              {kpis.anomalias_ia_activas}{" "}
              <span className="text-xs font-normal text-on-surface-muted">/ {kpis.alertas_activas} alertas</span>
            </p>
            <p className="text-[11px] text-critical font-medium opacity-0 group-hover:opacity-100 transition-opacity">
              Abrir bandeja de alertas
            </p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-critical transition-colors absolute top-3 right-3" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/mediciones")}
          title={shannon?.interpretacion || "Analítica de biodiversidad"}
          className="group text-left bg-surface-card rounded-xl p-4 border border-border-subtle hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center gap-3.5 relative"
        >
          <div className="w-11 h-11 rounded-lg bg-mint-soft text-primary group-hover:bg-primary group-hover:text-white transition-colors flex items-center justify-center shrink-0">
            <Leaf className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-on-surface-muted font-medium">Índice de Shannon</p>
            <p className="text-2xl font-mono font-bold text-primary">
              {shannon ? `${Number(shannon.indice_shannon_h).toFixed(2)} H'` : "—"}
            </p>
            <p className="text-[11px] text-primary font-medium truncate">
              {shannon?.interpretacion || "Ver biodiversidad"}
            </p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors absolute top-3 right-3" />
        </button>
      </div>

      {/* Microcopy oficial de Escalabilidad Territorial (Manual de Marca Sección 6) */}
      {summary && !summary.departamento.activo && (
        <div className="p-4 rounded-xl bg-inactive-container border border-border-subtle flex items-center gap-3 text-sm text-on-surface-muted">
          <MapPin className="w-5 h-5 text-inactive shrink-0" />
          <span>
            <strong className="text-on-surface">
              Próximamente — Sin estaciones bióticas desplegadas aún en este departamento ({summary.departamento.nombre}).
            </strong>{" "}
            Seleccione <strong className="text-primary">Huila (Activo)</strong> para visualizar el piloto operativo.
          </span>
        </div>
      )}

      {/* Mapa + Feed derecho de anomalías IA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-border-subtle shadow-xs overflow-hidden relative h-[520px]">
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Control de capas (HU15) */}
          <div className="absolute top-3 right-3 z-[400] bg-white/95 backdrop-blur rounded-xl shadow-md border border-border-subtle p-2 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-primary ml-1" />
            {Object.entries(TILE_LAYERS).map(([k, v]) => (
              <button
                key={k}
                onClick={() => setTileKey(k)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                  tileKey === k ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {v.label}
              </button>
            ))}
            <button
              onClick={() => setShowPolygons((s) => !s)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                showPolygons ? "bg-mint-soft text-primary border-emerald/40" : "text-on-surface-muted border-border-subtle"
              }`}
            >
              Reservas
            </button>
          </div>

          {/* Leyenda de estados (Figura 2 Manual de Marca) */}
          <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur rounded-lg shadow-sm border border-border-subtle px-3 py-2 text-[11px] space-y-1">
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald inline-block" /> Normal</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-warning inline-block" /> Advertencia / Batería &lt; 20%</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-critical inline-block" /> Alerta Crítica / Anomalía IA</div>
          </div>
        </div>

        {/* Feed en vivo de Anomalías IA y Alertas */}
        <div className="bg-white rounded-2xl border border-border-subtle shadow-xs flex flex-col h-[520px]">
          <div className="px-4 py-3.5 border-b border-border-subtle flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-critical animate-pulse" />
              <h3 className="font-display font-bold text-sm text-on-surface">Feed en Vivo — Alertas e IA</h3>
            </div>
            <span className="text-[11px] font-mono text-on-surface-muted">WS /ws/live</span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {summary?.feed_alertas?.length ? (
              summary.feed_alertas.map((a) => (
                <div
                  key={a.id_alerta}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    a.severidad === "Critica"
                      ? "bg-critical-container/40 border-critical/30"
                      : "bg-warning-container/40 border-warning/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-on-surface">
                      {a.origen === "IA_Anomalia" ? "Anomalía IA" : "Regla Umbral"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        a.severidad === "Critica" ? "bg-critical text-white" : "bg-warning text-white"
                      }`}
                    >
                      {a.severidad}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-snug">{a.mensaje}</p>
                  <p className="text-[10px] font-mono text-on-surface-muted">
                    {new Date(a.creada_en).toLocaleString()} · {a.estado}
                  </p>
                </div>
              ))
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-on-surface-muted text-center px-4">
                Sin alertas activas en este departamento.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
