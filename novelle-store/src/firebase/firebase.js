import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBinsPsRg_G9iDL0tMGaxXyvWxS7ceTVw0",
  authDomain: "novelle-55ffb.firebaseapp.com",
  projectId: "novelle-55ffb",
  storageBucket: "novelle-55ffb.firebasestorage.app",
  messagingSenderId: "718762430607",
  appId: "1:718762430607:web:3571cf4c7464331bb920fa",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export default app;