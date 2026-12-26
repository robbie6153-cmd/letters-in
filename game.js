let score = 0;
let timeLeft = 200;
let usedWords = new Set();
let currentWord = "";
let shuffledLetters = [];
let timerInterval;
let gameStarted = false;
let scoreSaveInProgress = false;
let scoreSaved = false;

const pendingScoreKey = "pendingLettersInScore";

const lettersEl = document.getElementById("letters");
const timeEl = document.getElementById("time");
const scoreEl = document.getElementById("score");
const inputEl = document.getElementById("wordInput");
const submitBtn = document.getElementById("submitBtn");
const messageEl = document.getElementById("message");
const finalScoreEl = document.getElementById("finalScore");
const loggedInBox = document.getElementById("loggedInBox");
const gameLoggedInBox = document.getElementById("gameLoggedInBox");

function getDictionaryArray() {
  if (typeof dictionary !== "undefined" && Array.isArray(dictionary)) {
    return dictionary;
  }
  if (typeof words !== "undefined" && Array.isArray(words)) {
    return words;
  }
  return null;
}

function getDailySeed() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return Number(`${today.getFullYear()}${month}${day}`);
}

function shuffleArray(arr, seed) {
  const result = [...arr];
  let randomSeed = seed;

  function seededRandom() {
    randomSeed = (randomSeed * 9301 + 49297) % 233280;
    return randomSeed / 233280;
  }

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(seededRandom() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function pickDailyWord() {
  const dict = getDictionaryArray();

  if (!dict) {
    messageEl.textContent = "Dictionary not loaded.";
    return "CHOCOLATE";
  }

  const nineLetterWords = dict
    .filter(word => typeof word === "string")
    .map(word => word.trim().toUpperCase())
    .filter(word => /^[A-Z]{9}$/.test(word));

  if (nineLetterWords.length === 0) {
    messageEl.textContent = "No 9-letter words found.";
    return "NOTEBOOKS";
  }

  const seed = getDailySeed();
  const index = Math.floor(Math.sin(seed) * 10000) % nineLetterWords.length;
  return nineLetterWords[Math.abs(index)];
}

function renderLetters() {
  lettersEl.replaceChildren();

  for (const letter of shuffledLetters) {
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.textContent = letter;
    lettersEl.append(tile);
  }
}

function canMakeWordFromLetters(word, letters) {
  const available = [...letters];

  for (const char of word) {
    const index = available.indexOf(char);
    if (index === -1) return false;
    available.splice(index, 1);
  }

  return true;
}

function calculatePoints(word) {
  const len = word.length;
  if (len < 3) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return len - 4;
  return 0;
}

function submitWord() {
  const dict = getDictionaryArray();
  const word = inputEl.value.trim().toUpperCase();

  if (timeLeft <= 0) return;

  if (word.length < 3) {
    messageEl.textContent = "Word must be at least 3 letters.";
    inputEl.value = "";
    return;
  }

  if (usedWords.has(word)) {
    messageEl.textContent = "You already used that word.";
    inputEl.value = "";
    return;
  }

  if (!canMakeWordFromLetters(word, shuffledLetters)) {
    messageEl.textContent = "That word can't be made from these letters.";
    inputEl.value = "";
    return;
  }

  if (dict && !dict.map(w => String(w).trim().toUpperCase()).includes(word)) {
    messageEl.textContent = "That word is not in the dictionary.";
    inputEl.value = "";
    return;
  }

  const points = calculatePoints(word);
  usedWords.add(word);
  score += points;
  scoreEl.textContent = score;
  messageEl.textContent = `Accepted: ${word} (+${points})`;
  inputEl.value = "";
}

function setScoreStatus(message) {
  document.getElementById("scoreSaveStatus").textContent = message;
}

function updateScoreButtons() {
  document.getElementById("finalSubmitScoreBtn").disabled =
    scoreSaveInProgress || scoreSaved;

  document.getElementById("viewLeaderboardBtn").disabled =
    scoreSaveInProgress;
}

function goToLeaderboard() {
  if (!scoreSaveInProgress) {
    window.location.href = "leaderboard.html";
  }
}

function showCreateAccount() {
  window.location.href = "account.html";
}

function showLogin() {
  window.location.href = "account.html";
}

function goHome() {
  window.location.href = "index.html";
}

function showScorePanel(finalScore, heading, onSubmit) {
  finalScoreEl.innerHTML = `
    <p id="finalScoreSummary"></p>
    <div class="end-buttons">
      <button id="finalSubmitScoreBtn" class="submit-score-btn" type="button">
        Submit Score
      </button>
      <button id="viewLeaderboardBtn" class="leaderboard-btn" type="button">
        View Leaderboard
      </button>
    </div>
    <p id="scoreSaveStatus" role="status"></p>
  `;

  document.getElementById("finalScoreSummary").textContent =
    `${heading} Your score was ${finalScore}.`;

  document.getElementById("finalSubmitScoreBtn")
    .addEventListener("click", onSubmit);

  document.getElementById("viewLeaderboardBtn")
    .addEventListener("click", goToLeaderboard);

  updateScoreButtons();
}

async function saveScore(finalScore, pendingScore = null) {
  if (scoreSaveInProgress || scoreSaved) return;

  scoreSaveInProgress = true;
  updateScoreButtons();
  setScoreStatus("Saving your score…");

  try {
    const auth = window.auth;

    if (typeof auth?.authStateReady === "function") {
      await auth.authStateReady();
    }

    const user = auth ? auth.currentUser : window.robTechCurrentUser;

    if (!user) {
      localStorage.setItem(pendingScoreKey, String(finalScore));
      setScoreStatus("Score saved on this device. Opening the account page…");
      showCreateAccount();
      return;
    }

    if (typeof window.submitRobTechScore !== "function") {
      throw new Error("The leaderboard score writer is not ready.");
    }

    const saveResult = window.submitRobTechScore(finalScore);

    if (typeof saveResult?.then !== "function") {
      throw new Error("The leaderboard score writer did not confirm the save.");
    }

    const result = await saveResult;

    if (result === false || result?.success === false) {
      throw new Error(result?.message || "The leaderboard rejected the score.");
    }

    scoreSaved = true;
    setScoreStatus(`Score saved to the leaderboard: ${finalScore}.`);

    if (pendingScore !== null) {
      try {
        if (localStorage.getItem(pendingScoreKey) === pendingScore) {
          localStorage.removeItem(pendingScoreKey);
        }

        const url = new URL(window.location.href);
        url.searchParams.delete("submitPendingScore");
        window.history.replaceState(window.history.state, "", url);
      } catch (error) {
        console.error("Could not clear the pending score:", error);
      }
    }

    try {
      await updateLettersInStats(finalScore);
    } catch (error) {
      console.error("Leaderboard score saved, but profile stats failed:", error);
    }
  } catch (error) {
    console.error("Leaderboard submission failed:", error);
    const detail = error?.message || "Unknown error.";
    setScoreStatus(`Couldn’t confirm your leaderboard score. ${detail} You can try again.`);
  } finally {
    scoreSaveInProgress = false;
    updateScoreButtons();
  }
}

function submitScore() {
  if (timeLeft > 0) return;
  return saveScore(score);
}

function updateLoginDisplay() {
  const username = window.robTechUsername;

  if (loggedInBox) {
    loggedInBox.replaceChildren();
    if (username) {
      const name = document.createElement("strong");
      name.textContent = username;
      loggedInBox.append("Logged in as", document.createElement("br"), name);
    }
  }

  if (gameLoggedInBox) {
    gameLoggedInBox.replaceChildren();
    if (username) {
      const name = document.createElement("strong");
      name.textContent = username;
      gameLoggedInBox.append("Logged in as ", name);
    }
  }
}

function startGame() {
  if (gameStarted || scoreSaveInProgress) return;

  gameStarted = true;
  scoreSaved = false;
  currentWord = pickDailyWord();
  shuffledLetters = shuffleArray(currentWord.split(""), getDailySeed());
  renderLetters();

  timeEl.textContent = timeLeft;
  scoreEl.textContent = score;

  timerInterval = setInterval(() => {
    timeLeft--;
    timeEl.textContent = timeLeft;

    if (timeLeft <= 0) {
      timeEl.textContent = 0;
      endGame();
    }
  }, 1000);
}

function endGame() {
  clearInterval(timerInterval);
  inputEl.disabled = true;
  submitBtn.disabled = true;
  messageEl.textContent = "";

  showScorePanel(score, "Game’s up.", submitScore);
}

async function updateLettersInStats(finalScore) {
  const user = window.auth?.currentUser;
  const db = window.db;

  if (!user || !db) {
    console.log("Stats not saved: user or database not ready.");
    return;
  }

  const today = new Date().toISOString().split("T")[0];

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toISOString().split("T")[0];

  const statsRef = window.doc(db, "users", user.uid, "stats", "lettersIn");
  const statsSnap = await window.getDoc(statsRef);
  const stats = statsSnap.exists() ? statsSnap.data() : {};

  let currentStreak = 1;

  if (stats.lastPlayedDate === today) {
    currentStreak = stats.currentStreak || 1;
  } else if (stats.lastPlayedDate === yesterday) {
    currentStreak = (stats.currentStreak || 0) + 1;
  }

  const timesPlayed = (stats.timesPlayed || 0) + 1;
  const totalScore = (stats.totalScore || 0) + finalScore;
  const highestScore = Math.max(stats.highestScore || 0, finalScore);
  const averageScore = Math.round(totalScore / timesPlayed);
  const longestStreak = Math.max(stats.longestStreak || 0, currentStreak);

  await window.setDoc(statsRef, {
    timesPlayed,
    highestScore,
    totalScore,
    averageScore,
    longestStreak,
    currentStreak,
    lastPlayedDate: today
  }, { merge: true });

  console.log("Stats saved");
}

submitBtn.addEventListener("click", submitWord);

inputEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    submitWord();
  }
});

window.submitScore = submitScore;
window.showCreateAccount = showCreateAccount;
window.showLogin = showLogin;
window.goHome = goHome;
window.startGame = startGame;
window.goToLeaderboard = goToLeaderboard;

updateLoginDisplay();
setInterval(updateLoginDisplay, 500);

window.addEventListener("load", () => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("submitPendingScore") !== "true") return;

  let pendingScore;

  try {
    pendingScore = localStorage.getItem(pendingScoreKey);
  } catch (error) {
    console.error("Could not read the pending score:", error);
    return;
  }

  if (pendingScore === null || !/^\d+$/.test(pendingScore)) return;

  const finalScore = Number(pendingScore);
  if (!Number.isSafeInteger(finalScore)) return;

  const submitPendingScore = () => saveScore(finalScore, pendingScore);

  showScorePanel(finalScore, "You have a score waiting to be submitted.", submitPendingScore);
  void submitPendingScore();
});