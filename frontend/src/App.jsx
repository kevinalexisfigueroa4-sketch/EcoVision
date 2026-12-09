import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { TerritoryProvider } from "./context/TerritoryContext";
import Layout from "./components/Layout";
import AuthPage from "./pages/AuthPage";
import MapPage from "./pages/MapPage";
import DevicesPage from "./pages/DevicesPage";
import SensorsPage from "./pages/SensorsPage";
import MeasurementsPage from "./pages/MeasurementsPage";
import AlertsPage from "./pages/AlertsPage";
import AdminPage from "./pages/AdminPage";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-primary font-display font-bold">
        Cargando EcoVision...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <TerritoryProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/mapa" replace />} />
              <Route path="mapa" element={<MapPage />} />
              <Route path="dispositivos" element={<DevicesPage />} />
              <Route path="sensores" element={<SensorsPage />} />
              <Route path="mediciones" element={<MeasurementsPage />} />
              <Route path="alertas" element={<AlertsPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/mapa" replace />} />
          </Routes>
        </BrowserRouter>
      </TerritoryProvider>
    </AuthProvider>
  );
}
