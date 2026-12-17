
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCoEEptee6afUA2ACgieNC_BhLP2sfdTBo",
  authDomain: "attendancereport-2373e.firebaseapp.com",
  projectId: "attendancereport-2373e",
  storageBucket: "attendancereport-2373e.firebasestorage.app",
  messagingSenderId: "704833798823",
  appId: "1:704833798823:web:ff7559f1f88b131d135182",
  measurementId: "G-RR6GJJQ0GX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Services
export const auth = getAuth(app);
export const db = getFirestore(app);
