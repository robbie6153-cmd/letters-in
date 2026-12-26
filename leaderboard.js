import { db } from "./firebase-config.js";

import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot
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

  // Pick one change time in each local-time window.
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

  return scores;
}

function startLeaderboard() {
  if (!leaderboardList) {
    console.error("leaderboardList not found");
    return;
  }

  const status = document.createElement("p");
  status.setAttribute("role", "status");

  const list = document.createElement("ol");

  const note = document.createElement("small");
  note.textContent =
    "This leaderboard includes rotating computer-generated challenge scores alongside player submissions.";

  leaderboardList.replaceChildren(status, list, note);

  let displayedDay = "";
  let displayedPeriod = -1;
  let playerScores = [];
  let botScores = [];
  let stopListening;

  function renderLeaderboard() {
    // Player entries come first when scores are tied.
    const scores = [...playerScores, ...botScores]
      .sort((a, b) => b.score - a.score);

    const rows = document.createDocumentFragment();

    for (const entry of scores) {
      const row = document.createElement("li");
      const username = document.createElement("strong");

      username.textContent = entry.username || "Player";
      row.append(username, ` — ${entry.score}`);
      rows.append(row);
    }

    list.replaceChildren(rows);
  }

  function refreshLeaderboard() {
    const now = new Date();
    const todayId = getTodayId(now);
    const daySeed = Number(todayId.replaceAll("-", ""));
    const period = getBotPeriod(now, daySeed);
    const dayChanged = todayId !== displayedDay;

    if (!dayChanged && period === displayedPeriod) return;

    displayedPeriod = period;
    botScores = getBotScores(daySeed, period);

    if (dayChanged) {
      stopListening?.();
      displayedDay = todayId;
      playerScores = [];
      status.textContent = "Loading player scores…";
      status.hidden = false;

      const scoresRef = collection(
        db,
        "leaderboards",
        "letters-in",
        "days",
        todayId,
        "scores"
      );

      const scoresQuery = query(
        scoresRef,
        orderBy("score", "desc"),
        limit(20)
      );

      stopListening = onSnapshot(
        scoresQuery,
        (snapshot) => {
          if (displayedDay !== todayId) return;

          playerScores = snapshot.docs.map((scoreDoc) => scoreDoc.data());
          status.textContent = "";
          status.hidden = true;
          renderLeaderboard();
        },
        (error) => {
          if (displayedDay !== todayId) return;

          console.error("Error loading player scores:", error);
          status.textContent = "Couldn’t load player scores. Reload to try again.";
          status.hidden = false;
        }
      );
    }

    renderLeaderboard();
  }

  refreshLeaderboard();
  window.setInterval(refreshLeaderboard, 60_000);
}

startLeaderboard();