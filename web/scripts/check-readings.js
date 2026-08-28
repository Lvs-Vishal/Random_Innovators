const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, limit, orderBy } = require("firebase/firestore");
require("dotenv").config({ path: ".env.local" });

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
});
const db = getFirestore(app);

async function check() {
  const snap = await getDocs(query(collection(db, "readings"), limit(10)));
  console.log(`Found ${snap.docs.length} recent readings`);
  snap.docs.forEach(d => console.log(d.id, d.data()));
}
check().then(() => process.exit(0));
