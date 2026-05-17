import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBZOQ03k3hK6E9p0dFfXa6hX_04wALuImQ",
  authDomain: "medellin-real1.firebaseapp.com",
  projectId: "medellin-real1",
  storageBucket: "medellin-real1.firebasestorage.app",
  messagingSenderId: "839102500467",
  appId: "1:839102500467:web:c0ae0a95aaeb5c845de406"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true
});
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const logOut = () => {
  localStorage.removeItem("mdl_bypass_auth");
  return signOut(auth);
};
