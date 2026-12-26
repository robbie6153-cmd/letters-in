import { db } from "./firebase-config.js";

import {
  collection,
  query,
  orderBy,
  limit,
  getDocs
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

const leaderboardList = document.getElementById("leaderboardList");

const botNames = [
  "Purple Aki",
  "MUFC",
  "ScouseJack",
  "Housewife",
  "LeeLee",
  "Henry VIII",
  "Vote Reform",
  "PowerMidget",
  "Hung Bill",
  "Wet n Hairy",
  "Blonde Bombshell",
  "Austrian Painter",
  "CCCP",
  "Horny Goatweed",
  "Devil in Disguise",
  "Mohammed Khan",
  "Robbie1990",
  "Cheryl the Great",
  "White God",
  "Nigga With Attitude"
];

function getTodayId(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function createRandom(seed) {
  let state = seed >>> 0;

  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function getBotPeriod(now, daySeed) {
  const random = createRandom(daySeed);
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();

  // Pick one change time in each of three local-time windows.
  const changeMinutes = [
    6 * 60 + Math.floor(random() * 180),
    11 * 60 + Math.floor(random() * 240),
    17 * 60 + Math.floor(random() * 240)
  ];

  return changeMinutes.filter((minute) => minuteOfDay >= minute).length;
}

function getBotScores(daySeed, period) {
  const random = createRandom(daySeed * 4 + period);
  const names = [...botNames];
  const count = 5 + Math.floor(random() * 11);
  const scores = [];

  for (let index = 0; index < count; index++) {
    const pick = index + Math.floor(random() * (names.length - index));
    [names[index], names[pick]] = [names[pick], names[index]];

    scores.push({
      username: names[index],
      score: 15 + Math.floor(random() * 21)
    });
  }

  return scores.sort((a, b) => b.score - a.score);
}

function renderScores(section, heading, entries, emptyMessage, ordered) {
  const title = document.createElement("h2");
  title.textContent = heading;
  section.replaceChildren(title);

  if (entries.length === 0) {
    const message = document.createElement("p");
    message.textContent = emptyMessage;
    section.append(message);
    return;
  }

  const list = document.createElement(ordered ? "ol" : "ul");

  for (const entry of entries) {
    const row = document.createElement("li");
    const name = document.createElement("strong");

    name.textContent = entry.username || "Player";
    row.append(name, ` — ${entry.score}`);
    list.append(row);
  }

  section.append(list);
}

function startLeaderboard() {
  if (!leaderboardList) {
    console.error("leaderboardList not found");
    return;
  }

  const playersSection = document.createElement("section");
  const botsSection = document.createElement("section");
  leaderboardList.replaceChildren(playersSection, botsSection);

  let displayedDay = "";
  let displayedPeriod = -1;

  async function loadPlayerScores(todayId) {
    renderScores(playersSection, "Player rankings", [], "Loading scores…", true);

    try {
      const scoresRef = collection(
        db, "leaderboards", "word-steps", "days", todayId, "scores"
      );
      const scoresQuery = query(scoresRef, orderBy("score", "desc"), limit(20));
      const snapshot = await getDocs(scoresQuery);

      if (todayId !== displayedDay) return;

      const entries = snapshot.docs.map((scoreDoc) => scoreDoc.data());
      renderScores(
        playersSection,
        "Player rankings",
        entries,
        "No player scores yet. Be the first to submit one!",
        true
      );
    } catch (error) {
      if (todayId !== displayedDay) return;

      console.error("Error loading leaderboard:", error);
      renderScores(
        playersSection,
        "Player rankings",
        [],
        "Couldn’t load player scores. Reload the page to try again.",
        true
      );
    }
  }

  function refreshLeaderboard() {
    const now = new Date();
    const todayId = getTodayId(now);
    const daySeed = Number(todayId.replaceAll("-", ""));
    const period = getBotPeriod(now, daySeed);
    const dayChanged = todayId !== displayedDay;

    if (dayChanged) {
      displayedDay = todayId;
      void loadPlayerScores(todayId);
    }

    if (dayChanged || period !== displayedPeriod) {
      displayedPeriod = period;
      renderScores(
        botsSection,
        "Today's Leaderboard",
        getBotScores(daySeed, period),
        "",
        false
      );
    }
  }

  refreshLeaderboard();
  window.setInterval(refreshLeaderboard, 60_000);
}

startLeaderboard();