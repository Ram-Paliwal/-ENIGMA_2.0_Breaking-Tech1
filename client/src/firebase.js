import { initializeApp } from "firebase/app";
import {
    getAuth,
    GoogleAuthProvider,
    OAuthProvider,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyBpNYV9ei-S_HmtOol-6BWuWHMSsCMlhQ0",
    authDomain: "pranvaayu-c9904.firebaseapp.com",
    projectId: "pranvaayu-c9904",
    storageBucket: "pranvaayu-c9904.firebasestorage.app",
    messagingSenderId: "730244847102",
    appId: "1:730244847102:web:054a69ea442b9a745a5caf",
    measurementId: "G-DGBBKJGM87",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
export const appleProvider = new OAuthProvider("apple.com");
