const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, limit, query } = require("firebase/firestore");
require("dotenv").config({ path: ".env.local" });

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
});
const db = getFirestore(app);

async function test() {
  const snap = await getDocs(query(collection(db, "readings"), limit(5)));
  snap.docs.forEach(d => {
    const data = d.data();
    console.log(d.id, "recorded_at:", data.recorded_at, "type:", typeof data.recorded_at);
  });
}
test().then(() => process.exit(0));
