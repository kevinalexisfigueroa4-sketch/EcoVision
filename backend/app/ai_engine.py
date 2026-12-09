import math
import statistics
import time
from typing import List, Tuple


def evaluate_anomaly(
    valor: float,
    historial: List[float],
    rango_min: float,
    rango_max: float,
    z_threshold: float = 2.5,
) -> Tuple[bool, float, str, str, float]:
    """
    Motor de Detección de Anomalías IA (Z-Score móvil + MAD robusto + Línea base ecológica).
    Cumple RF-23 y RNF-09 (< 200 ms por lectura).
    Retorna: (es_anomalia, puntaje_anomalia, severidad, motivo, latencia_ms)
    """
    t0 = time.perf_counter()
    span = max(abs(rango_max - rango_min), 1.0)
    midpoint = (rango_min + rango_max) / 2.0

    z_score = 0.0
    mad_score = 0.0

    if len(historial) >= 5:
        mean_val = statistics.fmean(historial)
        stdev_val = statistics.pstdev(historial)
        if stdev_val > 1e-6:
            z_score = abs(valor - mean_val) / stdev_val
        elif abs(valor - mean_val) > span * 0.15:
            z_score = 4.0

        median_val = statistics.median(historial)
        abs_devs = [abs(x - median_val) for x in historial]
        mad = statistics.median(abs_devs)
        if mad > 1e-6:
            mad_score = 0.6745 * abs(valor - median_val) / mad

    # Desviación frente al rango ecológico esperado del sensor
    range_dev = 0.0
    if valor > rango_max:
        range_dev = ((valor - rango_max) / span) * 4.5 + 1.8
    elif valor < rango_min:
        range_dev = ((rango_min - valor) / span) * 4.5 + 1.8

    score = round(min(max(z_score, mad_score, range_dev), 99.999), 3)
    is_anomaly = score >= z_threshold or valor > rango_max or valor < rango_min

    if score >= 4.0 or valor > rango_max + span * 0.25 or valor < rango_min - span * 0.25:
        severidad = "Critica"
    elif is_anomaly:
        severidad = "Advertencia"
    else:
        severidad = "Informativa"

    if valor > rango_max:
        motivo = f"Lectura ({valor:.2f}) supera línea base máxima ({rango_max:.2f}); puntaje IA={score:.2f}"
    elif valor < rango_min:
        motivo = f"Lectura ({valor:.2f}) por debajo de línea base mínima ({rango_min:.2f}); puntaje IA={score:.2f}"
    elif is_anomaly:
        motivo = f"Desviación estadística anómala detectada por IA (Z/MAD={score:.2f}, valor={valor:.2f})"
    else:
        motivo = f"Lectura dentro de comportamiento esperado (media ref={midpoint:.2f})"

    latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return is_anomaly, score, severidad, motivo, latency_ms


def calculate_shannon_index(species_counts: dict) -> dict:
    """
    Calcula Riqueza (S), Abundancia Total (N), Índice de Shannon-Wiener (H')
    y Equitatividad de Pielou (J') según RF-21 / HU47.
    """
    counts = [c for c in species_counts.values() if c > 0]
    richness = len(counts)
    total = sum(counts)
    if total == 0 or richness == 0:
        return {
            "riqueza_especies_s": 0,
            "abundancia_total_n": 0,
            "indice_shannon_h": 0.0,
            "equitatividad_pielou_j": 0.0,
            "interpretacion": "Sin registros bióticos en el periodo seleccionado",
        }
    h = -sum((c / total) * math.log(c / total) for c in counts)
    h = round(h, 4)
    j = round(h / math.log(richness), 4) if richness > 1 else 1.0
    if h >= 2.0:
        interp = "Alta diversidad biótica"
    elif h >= 1.2:
        interp = "Diversidad biótica moderada"
    else:
        interp = "Diversidad biótica baja / ecosistema bajo presión"
    return {
        "riqueza_especies_s": richness,
        "abundancia_total_n": total,
        "indice_shannon_h": h,
        "equitatividad_pielou_j": j,
        "interpretacion": interp,
    }
