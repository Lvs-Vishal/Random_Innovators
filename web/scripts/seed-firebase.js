const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, writeBatch, doc } = require("firebase/firestore");
require("dotenv").config({ path: ".env.local" });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey) {
  console.warn("Firebase configuration not found in .env.local. Skipping seed.");
  process.exit(0);
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const PLUGINS = [
  {
    slug: "sound-level",
    name: "Sound Sensor",
    sensor_chip: "Sound sensor module (analog/digital mic)",
    category: "Sensing",
    metric_key: "sound_level",
    unit: "dB (rel)",
    warn_above: 70,
    crit_above: 85,
    author: "nodeframe-core",
    installed: true,
    target_slot: "A1",
    description: "Installed in slot A1, running now.",
  },
  {
    slug: "ambient-light",
    name: "Light / Color Sensor",
    sensor_chip: "TCS34725 (RGB color + ambient light)",
    category: "Sensing",
    metric_key: "lux",
    unit: "lux",
    warn_above: 900,
    crit_above: 1200,
    author: "nodeframe-core",
    installed: true,
    target_slot: "A2",
    description: "Installed in slot A2, running now.",
  },
  {
    slug: "temperature",
    name: "Temperature",
    sensor_chip: "Digital temperature probe",
    category: "Sensing",
    metric_key: "temperature",
    unit: "°C",
    warn_above: 29,
    crit_above: 33,
    author: "nodeframe-core",
    installed: true,
    target_slot: "A3",
    description: "Installed in slot A3, running now.",
  },
  {
    slug: "proximity",
    name: "Proximity",
    sensor_chip: "HC-SR04 (Ultrasonic)",
    category: "Sensing",
    metric_key: "distance_cm",
    unit: "cm",
    warn_below: 30,
    crit_below: 12,
    author: "nodeframe-core",
    installed: true,
    target_slot: "A4",
    description: "Installed in slot A4, running now.",
  },
  {
    slug: "gas-level",
    name: "Gas Level",
    sensor_chip: "MQ-6 (LPG/Propane)",
    category: "Safety",
    metric_key: "gas_ppm",
    unit: "ppm",
    warn_above: 400,
    crit_above: 650,
    author: "nodeframe-core",
    installed: false,
    target_slot: "B1",
    description: "MQ-6 gas sensor plugin — detects LPG/propane in ppm.",
  },
  {
    slug: "access-control",
    name: "Access Control",
    sensor_chip: "MFRC522 RFID",
    category: "Security",
    metric_key: null,
    unit: null,
    author: "nodeframe-core",
    installed: false,
    target_slot: "B2",
    description: "MFRC522 RFID reader plugin — badge-in/badge-out logging.",
  },
  {
    slug: "vibration",
    name: "Vibration",
    sensor_chip: "ADXL345 (accelerometer)",
    category: "Mechanical",
    metric_key: "vibration_g",
    unit: "g (RMS)",
    warn_above: 0.18,
    crit_above: 0.3,
    author: "nodeframe-core",
    installed: false,
    target_slot: "B3",
    description: "3-axis accelerometer plugin for RMS vibration monitoring.",
  },
  {
    slug: "soil-moisture",
    name: "Soil Moisture",
    sensor_chip: "Capacitive probe",
    category: "Environmental",
    metric_key: "soil_pct",
    unit: "%",
    warn_below: 18,
    crit_below: 8,
    author: "nodeframe-core",
    installed: false,
    target_slot: "C1",
    description: "Capacitive soil-moisture plugin.",
  },
];

const MODULES = [
  {
    id: "mod-sound-01",
    plugin_slug: "sound-level",
    label: "Sound Sensor",
    slot: "A1",
    status: "warning",
    connected_at: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: "mod-light-01",
    plugin_slug: "ambient-light",
    label: "Light / Color Sensor",
    slot: "A2",
    status: "good",
    connected_at: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: "mod-temp-01",
    plugin_slug: "temperature",
    label: "Temperature",
    slot: "A3",
    status: "good",
    connected_at: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    id: "mod-proximity-01",
    plugin_slug: "proximity",
    label: "Proximity",
    slot: "A4",
    status: "good",
    connected_at: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
];

async function seed() {
  console.log("1. Deleting existing data...");
  const collections = ["readings", "events", "modules", "plugins"];
  
  for (const c of collections) {
    const querySnapshot = await getDocs(collection(db, c));
    
    // Firestore limits batch writes to 500 operations, so chunk it if necessary
    // Here we'll just loop and batch
    let batch = writeBatch(db);
    let count = 0;
    
    for (const d of querySnapshot.docs) {
      batch.delete(d.ref);
      count++;
      if (count === 500) {
        await batch.commit();
        batch = writeBatch(db);
        count = 0;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
  }

  const batch = writeBatch(db);
  console.log("2. Upserting canonical plugins...");
  for (const p of PLUGINS) {
    batch.set(doc(db, "plugins", p.slug), p);
  }

  console.log("3. Inserting modules...");
  for (const m of MODULES) {
    batch.set(doc(db, "modules", m.id), m);
  }

  console.log("4. Generating current readings...");
  const now = new Date().toISOString();
  const readings = [
    { module_id: "mod-sound-01", metric_key: "sound_level", value: 71.0, unit: "dB (rel)", recorded_at: now },
    { module_id: "mod-light-01", metric_key: "lux", value: 420.0, unit: "lux", recorded_at: now },
    { module_id: "mod-temp-01", metric_key: "temperature", value: 24.5, unit: "°C", recorded_at: now },
    { module_id: "mod-proximity-01", metric_key: "distance_cm", value: 57.3, unit: "cm", recorded_at: now },
  ];

  for (let i = 0; i < readings.length; i++) {
    batch.set(doc(db, "readings", `reading-${i}`), readings[i]);
  }

  console.log("5. Inserting initial events...");
  const events = [
    {
      module_id: "mod-sound-01",
      event_type: "threshold_warning",
      severity: "warning",
      message: "Sound level exceeded warning threshold (71 dB > 70 dB)",
      created_at: new Date(Date.now() - 300000).toISOString(),
    },
    {
      module_id: null,
      event_type: "system_boot",
      severity: "info",
      message: "Nodeframe Core v2.4.1 initialized. 4/8 slots occupied.",
      created_at: new Date(Date.now() - 3600000 * 6).toISOString(),
    },
  ];
  
  for (let i = 0; i < events.length; i++) {
    batch.set(doc(db, "events", `event-${i}`), events[i]);
  }

  await batch.commit();
  console.log("Firebase database successfully seeded!");
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
