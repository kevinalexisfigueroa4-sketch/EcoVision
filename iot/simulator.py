"""
EcoVision — Simulador IoT Standalone (Python + MQTT / HTTP)
Publica tramas JSON en el tópico ecovision/colombia/huila/{dispositivo_id}/telemetry
(o directamente al endpoint /api/v1/telemetry/ingest si no hay bróker Mosquitto activo).
"""
import argparse
import json
import random
import time
import urllib.request

SENSORS = [
    ("SN-TEMP-01", 1, 24.0, 34.0),
    ("SN-HUM-01", 1, 42.0, 70.0),
    ("SN-BIO-02", 2, 35.0, 62.0),
    ("SN-TEMP-02", 2, 16.0, 22.0),
    ("SN-TEMP-03", 3, 17.0, 24.0),
    ("SN-SUE-04", 4, 30.0, 75.0),
]


def send_http(api_url: str, codigo_sensor: str, valor: float):
    data = json.dumps(
        {"codigo_sensor": codigo_sensor, "valor": valor, "origen_flujo": "Simulador_Python"}
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{api_url.rstrip('/')}/api/v1/telemetry/ingest",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    parser = argparse.ArgumentParser(description="EcoVision IoT Simulator")
    parser.add_argument("--mode", choices=["http", "mqtt"], default="http")
    parser.add_argument("--api-url", default="http://127.0.0.1:8000")
    parser.add_argument("--mqtt-host", default="127.0.0.1")
    parser.add_argument("--mqtt-port", type=int, default=1883)
    parser.add_argument("--interval", type=int, default=15)
    args = parser.parse_args()

    print(f"[EcoVision Simulator] Modo={args.mode} intervalo={args.interval}s")
    while True:
        code, disp_id, rmin, rmax = random.choice(SENSORS)
        mid = (rmin + rmax) / 2.0
        val = round(mid + random.uniform(-(rmax - rmin) * 0.25, (rmax - rmin) * 0.25), 2)
        if random.random() < 0.1:
            val = round(rmax + 12.5, 2)
        payload = {"codigo_sensor": code, "valor": val}
        if args.mode == "mqtt":
            import paho.mqtt.publish as publish

            topic = f"ecovision/colombia/huila/{disp_id}/telemetry"
            publish.single(topic, json.dumps(payload), hostname=args.mqtt_host, port=args.mqtt_port)
            print(f"[MQTT] {topic} -> {payload}")
        else:
            res = send_http(args.api_url, code, val)
            print(f"[HTTP] {code}={val} -> anomalia={res.get('es_anomalia_ia')} alertas={res.get('alertas_generadas')}")
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
