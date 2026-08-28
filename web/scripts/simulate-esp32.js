const { initializeApp } = require("firebase/app");
const { getFirestore, collection, addDoc, getDocs } = require("firebase/firestore");
require("dotenv").config({ path: ".env.local" });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Simulator state
const activeModules = [
  { id: "mod-sound-01", key: "sound_level", unit: "dB (rel)", base: 52, amp: 6, noise: 2.5 },
  { id: "mod-light-01", key: "lux", unit: "lux", base: 340, amp: 180, noise: 25 },
  { id: "mod-temp-01", key: "temperature", unit: "°C", base: 24.5, amp: 1.6, noise: 0.3 },
  { id: "mod-proximity-01", key: "distance_cm", unit: "cm", base: 145, amp: 60, noise: 8 },
];

let tick = 0;

async function pushReading() {
  tick++;
  console.log(`[Tick ${tick}] Pushing new readings...`);
  
  for (const mod of activeModules) {
    // Generate a sine wave with some noise
    const phase = tick * 0.1;
    let val = mod.base + mod.amp * Math.sin(phase) + (Math.random() - 0.5) * mod.noise;
    val = Math.round(val * 100) / 100;
    
    try {
      await addDoc(collection(db, "readings"), {
        module_id: mod.id,
        metric_key: mod.key,
        value: val,
        unit: mod.unit,
        recorded_at: new Date().toISOString()
      });
      console.log(`  -> ${mod.id}: ${val} ${mod.unit}`);
    } catch (e) {
      console.error(`Failed to push for ${mod.id}`, e);
    }
  }
}

console.log("Starting ESP32 Simulator... pushing data every 5 seconds.");
setInterval(pushReading, 5000);
pushReading(); // Push immediately once
