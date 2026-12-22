const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { getStorage } = require("firebase-admin/storage");
const path = require("path");
const fs = require("fs");

let serviceAccount;

// Production: Read credentials from Render Environment Variables
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  serviceAccount = JSON.parse(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  );
} 
// Local Development: Read credentials from local JSON file
else {
  serviceAccount = require(
    path.join(__dirname, "serviceAccountKey.json")
  );
}

const app = initializeApp({
  credential: cert(serviceAccount),
  storageBucket: "novelle-55ffb.firebasestorage.app",
});

const db = getFirestore(app);
const auth = getAuth(app);
const bucket = getStorage(app).bucket();

module.exports = {
  db,
  auth,
  bucket,
};