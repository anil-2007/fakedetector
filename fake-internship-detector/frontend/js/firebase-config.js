// ===========================
// FIREBASE CONFIGURATION
// ===========================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, doc, deleteDoc, query, orderBy, limit, Timestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDPsZdAedHmIdqFhBjISW2MFZYfIWti7Bo",
  authDomain: "project-rk2007.firebaseapp.com",
  projectId: "project-rk2007",
  storageBucket: "project-rk2007.firebasestorage.app",
  messagingSenderId: "698029149004",
  appId: "1:698029149004:web:97ae2ec9fcc86cfa5d9de9",
  measurementId: "G-3LB1XS9Y49"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

// ===========================
// FIREBASE DB HELPERS
// ===========================

/**
 * Save a poster analysis result to Firestore
 * @param {Object} data - { posterText, imageURL, result, confidence, reasons, keywords }
 * @returns {string} - Document ID
 */
async function savePosterAnalysis(data) {
  try {
    const docRef = await addDoc(collection(db, "posters"), {
      posterText: data.posterText || "",
      imageURL: data.imageURL || "",
      result: data.result, // "FAKE" or "REAL"
      confidence: data.confidence,
      reasons: data.reasons || [],
      keywords: data.keywords || [],
      timestamp: Timestamp.now()
    });
    return docRef.id;
  } catch (e) {
    console.error("Error saving to Firestore:", e);
    throw e;
  }
}

/**
 * Get all poster analyses from Firestore
 * @returns {Array} - Array of poster objects with id
 */
async function getAllPosters() {
  try {
    const q = query(collection(db, "posters"), orderBy("timestamp", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (e) {
    console.error("Error fetching from Firestore:", e);
    return [];
  }
}

/**
 * Delete a poster record from Firestore
 * @param {string} id - Document ID
 */
async function deletePoster(id) {
  try {
    await deleteDoc(doc(db, "posters", id));
    return true;
  } catch (e) {
    console.error("Error deleting from Firestore:", e);
    return false;
  }
}

/**
 * Upload image to Firebase Storage
 * @param {File} file
 * @returns {string} - Download URL
 */
async function uploadPosterImage(file) {
  try {
    const storageRef = ref(storage, `posters/${Date.now()}_${file.name}`);
    await uploadBytes(storageRef, file);
    const url = await getDownloadURL(storageRef);
    return url;
  } catch (e) {
    console.error("Error uploading image:", e);
    return "";
  }
}

// Export everything
export { db, storage, savePosterAnalysis, getAllPosters, deletePoster, uploadPosterImage };
