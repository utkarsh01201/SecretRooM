// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA4nmSbvH3rM7x_b5JZKiY3yRfLROTS3-c",
  authDomain: "secretroom-34529.firebaseapp.com",
  projectId: "secretroom-34529",
  storageBucket: "secretroom-34529.firebasestorage.app",
  messagingSenderId: "418712911863",
  appId: "1:418712911863:web:186241a65cafa77db578f2",
  measurementId: "G-P2QVPCXMCW"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export { signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut };
