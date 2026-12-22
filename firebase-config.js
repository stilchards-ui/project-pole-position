/* Your Firebase web app settings. These identify your project; they are not passwords.
   Security comes from the rules in firestore.rules. */
window.firebaseConfig = {
  apiKey: "AIzaSyDLDRPe9ZfeFMFzo042brOP05sR0-nF2qU",
  authDomain: "project-pole-position.firebaseapp.com",
  projectId: "project-pole-position",
  storageBucket: "project-pole-position.firebasestorage.app",
  messagingSenderId: "140261343111",
  appId: "1:140261343111:web:0f3f09720933cea4bd1d22"
};

/* The Google or email accounts allowed to use the teacher dashboard (must match firestore.rules). */
window.teacherEmails = [];  /* left empty so no email address is public; the rules in Firestore decide who is a teacher */
