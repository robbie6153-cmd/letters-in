import { auth, db } from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

window.auth = auth;

onAuthStateChanged(auth, async (user) => {
  window.robTechCurrentUser = user;

  const loginBtn = document.getElementById("loginBtn");
  const loggedInBox = document.getElementById("loggedInBox");
  const gameLoggedInBox = document.getElementById("gameLoggedInBox");
  let username = null;

  if (user) {
    username = user.email;

    try {
      const userSnap = await getDoc(doc(db, "users", user.uid));
      username = userSnap.data()?.username || user.email;
    } catch (error) {
      console.error("Could not load username:", error);
    }

    if (auth.currentUser?.uid !== user.uid) return;
  }

  window.robTechUsername = username;

  if (loggedInBox) {
    loggedInBox.textContent = username ? `Signed in as ${username}` : "";
  }

  if (gameLoggedInBox) {
    gameLoggedInBox.textContent = username ? `Signed in as ${username}` : "";
  }

  if (loginBtn) {
    loginBtn.style.display = user ? "none" : "block";
  }
});

function returnToGame() {
  const pendingScore = localStorage.getItem("pendingLettersInScore");

  window.location.href = pendingScore !== null
    ? "index.html?submitPendingScore=true"
    : "index.html";
}

window.signUp = async function () {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const username = document.getElementById("username").value.trim();

  if (!email || !password || !username) {
    alert("Please enter email, password and username.");
    return;
  }

  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);

    await setDoc(doc(db, "users", user.uid), {
      email,
      username,
      createdAt: serverTimestamp()
    });

    alert("Account created. You are now logged in.");
    returnToGame();
  } catch (error) {
    alert(error.message);
  }
};

window.logIn = async function () {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    alert("Please enter email and password.");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    alert("Logged in.");
    returnToGame();
  } catch (error) {
    alert(error.message);
  }
};

window.forgotPassword = async function () {
  const email = document.getElementById("email").value.trim();

  if (!email) {
    alert("Enter your email first.");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    alert("Password reset email sent.");
  } catch (error) {
    alert(error.message);
  }
};

window.logOut = async function () {
  await signOut(auth);
  alert("Logged out.");
};

function getTodayId() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${today.getFullYear()}-${month}-${day}`;
}

window.submitRobTechScore = async function (score) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in to submit your score.");
  }

  const uid = user.uid;
  const todayId = getTodayId();
  const userSnap = await getDoc(doc(db, "users", uid));
  const username = userSnap.data()?.username || "Player";

  const scoreRef = doc(
    db,
    "leaderboards",
    "letters-in",
    "days",
    todayId,
    "scores",
    uid
  );

  await setDoc(scoreRef, {
    uid,
    username,
    score,
    game: "letters-in",
    day: todayId,
    submittedAt: serverTimestamp()
  });
};