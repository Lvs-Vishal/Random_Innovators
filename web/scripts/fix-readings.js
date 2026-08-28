const { initializeApp } = require("firebase/app");
const { getFirestore, collection, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp, getDocs } = require("firebase/firestore");
require("dotenv").config({ path: ".env.local" });

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
});
const db = getFirestore(app);

console.log("Starting Firebase Data Fixer...");

let isInitialSync = true;
let readingIds = [];

// Listen to all readings
onSnapshot(collection(db, "readings"), (snapshot) => {
  snapshot.docChanges().forEach((change) => {
    if (change.type === "added") {
      const data = change.doc.data();
      const id = change.doc.id;
      readingIds.push(id);
      
      // If the ESP32 forgot to add a timestamp, we patch it immediately!
      if (!data.recorded_at && !isInitialSync) {
        console.log(`Patching missing timestamp for ${id}`);
        updateDoc(doc(db, "readings", id), {
          recorded_at: new Date()
        }).catch(console.error);
      }
    }
    if (change.type === "removed") {
      readingIds = readingIds.filter(rId => rId !== change.doc.id);
    }
  });

  isInitialSync = false;

  // Cleanup old documents to prevent the collection from growing infinitely
  // Keep only the newest 500 documents
  if (readingIds.length > 500) {
    const toDelete = readingIds.slice(0, readingIds.length - 500);
    console.log(`Cleaning up ${toDelete.length} old documents...`);
    toDelete.forEach(id => {
      deleteDoc(doc(db, "readings", id)).catch(console.error);
    });
    readingIds = readingIds.slice(readingIds.length - 500);
  }
});
