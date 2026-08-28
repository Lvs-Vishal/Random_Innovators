"use client";

// AiWiringGuide — Hardware-safe ESP32 Pin Allocation Engine
// Enforces exact pin mapping for all 10 platform sensors.

import type { SensorId } from "./hub-builder";

export interface WireRow {
  sensorPin: string;   // e.g. "DATA", "TRIG", "SDA"
  esp32Pin: number;    // GPIO number or Rail (3300 = 3.3V, 5000 = 5V, 0 = GND)
  wire: string;        // suggested wire color
  note: string;
}

export interface SensorWiring {
  sensorId: SensorId;
  sensorLabel: string;
  interface: string;   // "I2C", "SPI", "1-Wire Digital", "Digital", "Analog"
  rows: WireRow[];
  powerRows: WireRow[];
}

function buildDht11(): SensorWiring {
  return {
    sensorId: "dht11",
    sensorLabel: "DHT11 (Temp & Humidity)",
    interface: "1-Wire Digital",
    rows: [
      { sensorPin: "DATA", esp32Pin: 4, wire: "Yellow", note: "Connected to GPIO 4 (Add 10kΩ pull-up resistor to 3.3V)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildHcSr04(): SensorWiring {
  return {
    sensorId: "hcsr04",
    sensorLabel: "HC-SR04 (Ultrasonic Distance)",
    interface: "Digital (2-pin)",
    rows: [
      { sensorPin: "TRIG", esp32Pin: 16, wire: "Blue", note: "Connected to GPIO 16 (Output from ESP32)" },
      { sensorPin: "ECHO", esp32Pin: 17, wire: "Green", note: "Connected to GPIO 17 · Use 1kΩ+2kΩ voltage divider (5V → 3.3V logic)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 5000, wire: "Red", note: "5V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildMq6(): SensorWiring {
  return {
    sensorId: "mq6",
    sensorLabel: "MQ-6 (LPG / Gas Sensor)",
    interface: "Analog (ADC1)",
    rows: [
      { sensorPin: "AO (Analog Out)", esp32Pin: 34, wire: "Orange", note: "Connected to GPIO 34 (ADC1 channel — Wi-Fi safe)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 5000, wire: "Red", note: "5V rail (internal heater requires 5V)" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildSound(): SensorWiring {
  return {
    sensorId: "sound",
    sensorLabel: "ADIY Sound Level Sensor",
    interface: "Analog (ADC1)",
    rows: [
      { sensorPin: "AO (Analog Out)", esp32Pin: 35, wire: "Purple", note: "Connected to GPIO 35 (ADC1 channel — Wi-Fi safe)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V / 5V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildSoil(): SensorWiring {
  return {
    sensorId: "soil",
    sensorLabel: "Capacitive Soil Moisture",
    interface: "Analog (ADC1)",
    rows: [
      { sensorPin: "AO (Analog Out)", esp32Pin: 32, wire: "Brown", note: "Connected to GPIO 32 (ADC1 channel)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildFlame(): SensorWiring {
  return {
    sensorId: "flame",
    sensorLabel: "Flame Sensor",
    interface: "Digital Out",
    rows: [
      { sensorPin: "DO (Digital Out)", esp32Pin: 27, wire: "White", note: "Connected to GPIO 27 (Digital Input)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildBuzzer(): SensorWiring {
  return {
    sensorId: "buzzer",
    sensorLabel: "Active Buzzer Module",
    interface: "Digital Out",
    rows: [
      { sensorPin: "+ (Positive)", esp32Pin: 13, wire: "Yellow", note: "Connected to GPIO 13 (Digital / PWM Output)" },
    ],
    powerRows: [
      { sensorPin: "- (GND)", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildTcs34725(): SensorWiring {
  return {
    sensorId: "tcs34725",
    sensorLabel: "TCS34725 (Color / Lux Sensor)",
    interface: "I2C (Shared Bus)",
    rows: [
      { sensorPin: "SDA", esp32Pin: 21, wire: "Green", note: "Connected to GPIO 21 (Shared I2C Data line)" },
      { sensorPin: "SCL", esp32Pin: 22, wire: "Blue", note: "Connected to GPIO 22 (Shared I2C Clock line)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildSsd1306(): SensorWiring {
  return {
    sensorId: "ssd1306",
    sensorLabel: "SSD1306 OLED Display (0.96\" 128x64)",
    interface: "I2C (Shared Bus)",
    rows: [
      { sensorPin: "SDA", esp32Pin: 21, wire: "Green", note: "Connected to GPIO 21 (Shared I2C Data line)" },
      { sensorPin: "SCL", esp32Pin: 22, wire: "Blue", note: "Connected to GPIO 22 (Shared I2C Clock line)" },
    ],
    powerRows: [
      { sensorPin: "VCC", esp32Pin: 3300, wire: "Red", note: "3.3V rail" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

function buildMfrc522(): SensorWiring {
  return {
    sensorId: "mfrc522",
    sensorLabel: "MFRC522 (RFID Reader)",
    interface: "SPI Bus",
    rows: [
      { sensorPin: "SDA / SS", esp32Pin: 5, wire: "Orange", note: "Connected to GPIO 5 (Slave Select)" },
      { sensorPin: "SCK", esp32Pin: 18, wire: "Blue", note: "Connected to GPIO 18 (SPI Clock — shared bus)" },
      { sensorPin: "MISO", esp32Pin: 19, wire: "Green", note: "Connected to GPIO 19 (Master In Slave Out — shared bus)" },
      { sensorPin: "MOSI", esp32Pin: 23, wire: "Yellow", note: "Connected to GPIO 23 (Master Out Slave In — shared bus)" },
      { sensorPin: "RST", esp32Pin: 26, wire: "Purple", note: "Connected to GPIO 26 (Hardware Reset)" },
    ],
    powerRows: [
      { sensorPin: "3.3V", esp32Pin: 3300, wire: "Red", note: "3.3V rail — DO NOT CONNECT TO 5V" },
      { sensorPin: "GND", esp32Pin: 0, wire: "Black", note: "Any GND pin" },
    ],
  };
}

// ── Public assignment function ───────────────────────────────────────────────

export function assignPins(selectedSensors: SensorId[]): SensorWiring[] {
  const results: SensorWiring[] = [];

  for (const id of selectedSensors) {
    switch (id) {
      case "dht11":    results.push(buildDht11());    break;
      case "hcsr04":   results.push(buildHcSr04());   break;
      case "mq6":      results.push(buildMq6());      break;
      case "sound":    results.push(buildSound());    break;
      case "soil":     results.push(buildSoil());     break;
      case "flame":    results.push(buildFlame());    break;
      case "buzzer":   results.push(buildBuzzer());   break;
      case "tcs34725": results.push(buildTcs34725()); break;
      case "ssd1306":  results.push(buildSsd1306());  break;
      case "mfrc522":  results.push(buildMfrc522());  break;
    }
  }

  return results;
}

// ── Wire color dot ───────────────────────────────────────────────────────────

const WIRE_COLORS: Record<string, string> = {
  Red: "#e25454",
  Black: "#555",
  Yellow: "#f0b429",
  Green: "#35c26b",
  Blue: "#3987e5",
  White: "#d6d6d6",
  Orange: "#d97a3f",
  Purple: "#9085e9",
  Brown: "#8B4513",
};

function WireDot({ color }: { color: string }) {
  return (
    <span
      className="inline-block h-2.5 w-2.5 flex-none rounded-full border border-border-strong"
      style={{ background: WIRE_COLORS[color] ?? "#888" }}
      aria-hidden="true"
    />
  );
}

// ── Sensor wiring table ──────────────────────────────────────────────────────

function PinTable({ rows, ispower }: { rows: WireRow[]; ispower?: boolean }) {
  return (
    <table className="w-full text-left text-[12px]">
      <thead>
        <tr className="border-b border-border">
          <th className="pb-1.5 pr-4 font-mono text-[10px] font-medium tracking-[0.06em] text-ink-muted uppercase">
            Sensor Pin
          </th>
          <th className="pb-1.5 pr-4 font-mono text-[10px] font-medium tracking-[0.06em] text-ink-muted uppercase">
            {ispower ? "Rail" : "ESP32 GPIO"}
          </th>
          <th className="pb-1.5 pr-4 font-mono text-[10px] font-medium tracking-[0.06em] text-ink-muted uppercase">
            Wire
          </th>
          <th className="pb-1.5 font-mono text-[10px] font-medium tracking-[0.06em] text-ink-muted uppercase">
            Notes
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.sensorPin} className="border-b border-border/50 last:border-0">
            <td className="py-2 pr-4 font-mono font-medium text-ink">{row.sensorPin}</td>
            <td className="py-2 pr-4 font-mono tabular-nums text-teal">
              {ispower
                ? row.esp32Pin === 3300
                  ? "3.3V"
                  : row.esp32Pin === 5000
                    ? "5V"
                    : "GND"
                : `GPIO ${row.esp32Pin}`}
            </td>
            <td className="py-2 pr-4">
              <span className="flex items-center gap-1.5 text-ink-secondary">
                <WireDot color={row.wire} />
                {row.wire}
              </span>
            </td>
            <td className="py-2 text-ink-muted">{row.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Main exported component ──────────────────────────────────────────────────

export function AiWiringGuide({ selectedSensors }: { selectedSensors: SensorId[] }) {
  if (selectedSensors.length === 0) return null;

  const wirings = assignPins(selectedSensors);

  return (
    <section
      id="wiring-guide"
      className="mt-8 rounded-[12px] border border-border bg-surface"
      aria-labelledby="wiring-guide-heading"
    >
      <div className="border-b border-border px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3
            id="wiring-guide-heading"
            className="font-display text-[13px] font-extrabold tracking-[0.08em] text-ink uppercase"
          >
            ✨ AI Wiring Guide
          </h3>
          <span className="font-mono text-[11px] text-ink-muted">
            {selectedSensors.length} sensor{selectedSensors.length !== 1 ? "s" : ""} · ESP32 DevKit V1
          </span>
        </div>
        <p className="mt-1 text-[12px] text-ink-muted">
          Pin assignments are hardware-safe and conflict-free. Strapping pins (GPIO 0, 2, 12, 15) are strictly avoided.
        </p>
      </div>

      <div className="divide-y divide-border">
        {wirings.map((wiring) => (
          <div key={wiring.sensorId} className="px-5 py-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span className="font-semibold text-ink">{wiring.sensorLabel}</span>
              <span className="rounded-full border border-border-strong px-2 py-0.5 font-mono text-[10px] tracking-[0.05em] text-ink-muted uppercase">
                {wiring.interface}
              </span>
            </div>

            <div className="mb-3 overflow-x-auto">
              <PinTable rows={wiring.rows} />
            </div>

            {wiring.powerRows.length > 0 && (
              <div className="overflow-x-auto">
                <div className="mb-1.5 font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase">Power</div>
                <PinTable rows={wiring.powerRows} ispower />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-border px-5 py-3">
        <p className="font-mono text-[10.5px] text-ink-muted">
          ⚡ Always connect GND before signal wires. Verify voltage levels — the ESP32 logic level is 3.3V.
        </p>
      </div>
    </section>
  );
}
