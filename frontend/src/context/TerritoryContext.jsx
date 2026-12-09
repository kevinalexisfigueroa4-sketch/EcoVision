import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { apiRequest, buildWsUrl } from "../api/client";
import { useAuth } from "./AuthContext";

const TerritoryContext = createContext(null);

export function TerritoryProvider({ children }) {
  const { user } = useAuth();
  const [departamentos, setDepartamentos] = useState([]);
  const [selectedDepto, setSelectedDepto] = useState(null);
  const [busStatus, setBusStatus] = useState({ bus_estado: "ACTIVO", simulator_running: true, interval_seconds: 15 });
  const [openAlertsCount, setOpenAlertsCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [lastWsEvent, setLastWsEvent] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  const pushToast = (title, message, variant = "info") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-4), { id, title, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  };

  const dismissToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const refreshMeta = async (deptoId) => {
    if (!user) return;
    try {
      const [st, al] = await Promise.all([
        apiRequest("/api/v1/telemetry/status"),
        apiRequest(`/api/v1/alertas${deptoId ? `?id_departamento=${deptoId}` : ""}`),
      ]);
      setBusStatus(st);
      setOpenAlertsCount((al.contadores?.Abierta || 0) + (al.contadores?.["En Atencion"] || 0));
    } catch {
      // ignore transient errors
    }
  };

  useEffect(() => {
    if (!user) return;
    apiRequest("/api/v1/territorio/departamentos")
      .then((list) => {
        setDepartamentos(list);
        const huila = list.find((d) => d.activo) || list[0];
        setSelectedDepto(huila || null);
        if (huila) refreshMeta(huila.id_departamento);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || !selectedDepto) return;
    refreshMeta(selectedDepto.id_departamento);
    const poll = setInterval(() => refreshMeta(selectedDepto.id_departamento), 15000);
    return () => clearInterval(poll);
  }, [user, selectedDepto?.id_departamento]);

  // WebSocket con reconexión automática cada 5s (RNF-14)
  useEffect(() => {
    if (!user) return;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      try {
        const ws = new WebSocket(buildWsUrl());
        wsRef.current = ws;
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            setLastWsEvent({ ...msg, receivedAt: Date.now() });
            if (msg.type === "alert") {
              setOpenAlertsCount((c) => c + 1);
              pushToast(
                msg.data.origen === "IA_Anomalia" ? "Anomalía IA Detectada" : "Alerta de Umbral",
                msg.data.mensaje,
                msg.data.severidad === "Critica" ? "critical" : "warning"
              );
            } else if (msg.type === "biotic_sighting") {
              pushToast(
                "Nuevo Avistamiento Biótico",
                `${msg.data.especie} (${msg.data.confianza_ia_pct}% IA) en ${msg.data.codigo_nodo}`,
                "success"
              );
            }
          } catch {
            // ignore
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            reconnectTimer.current = setTimeout(connect, 5000);
          }
        };
        ws.onerror = () => ws.close();
      } catch {
        reconnectTimer.current = setTimeout(connect, 5000);
      }
    };

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [user]);

  return (
    <TerritoryContext.Provider
      value={{
        departamentos,
        selectedDepto,
        setSelectedDepto,
        busStatus,
        openAlertsCount,
        setOpenAlertsCount,
        toasts,
        pushToast,
        dismissToast,
        lastWsEvent,
        refreshMeta,
      }}
    >
      {children}
    </TerritoryContext.Provider>
  );
}

export function useTerritory() {
  return useContext(TerritoryContext);
}
