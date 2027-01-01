import { db } from "./firebase-config.js";

import {
  collection,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

const leaderboardList = document.getElementById("leaderboardList");

// ======================================================
// BOT USERNAMES
// Add as many additional usernames as you like below.
// Keep each username inside quotation marks with a comma.
// ======================================================

const botNames = [
  "Purple Aki",
  "MUFC",
  "ScouseJack",
  "Housewife",
  "LeeLee",
  "Henry VIII",
  "MAGA",
  "Vote Reform",
  "PowerMidget",
  "Hung Bill",
  "Wet n Hairy",
  "Blonde Bombshell",
  "Austrian Painter",
  "ChristIsKing",
  "CCCP",
  "Horny Goatweed",
  "Devil in Disguise",
  "Mohammed Khan",
  "Upside Down Pineapple",
  "Paul",
  "Robbie1990",
  "Cheryl the Great",
  "White God",
  "Nigga With Attitude",

  // ADD MORE USERNAMES HERE

];

// ======================================================
// BOT SCORE SETTINGS
// ======================================================

const minimumBotScore = 15;
const maximumBotScore = 35;

// ======================================================
// DAILY APPEARANCE SCHEDULE
// Times are expressed in minutes from midnight.
// ======================================================

const botSchedule = [
  {
    count: 1,
    start: 2 * 60,
    end: 2 * 60 + 30
  },
  {
    count: 1,
    start: 6 * 60,
    end: 6 * 60 + 30
  },
  {
    count: 3,
    start: 8 * 60,
    end: 9 * 60
  },
  {
    count: 2,
    start: 12 * 60,
    end: 12 * 60 + 30
  },
  {
    count: 4,
    start: 14 * 60,
    end: 20 * 60
  }
];

// ======================================================
// GET TODAY'S DATE
// ======================================================

function getTodayId(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${date.getFullYear()}-${month}-${day}`;
}

// ======================================================
// SEEDED RANDOM NUMBER GENERATOR
// Produces the same daily selection on every refresh.
// ======================================================

function createRandom(seed) {
  let state = seed >>> 0;

  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;

    let value = Math.imul(
      state ^ (state >>> 15),
      state | 1
    );

    value ^= value + Math.imul(
      value ^ (value >>> 7),
      value | 61
    );

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// ======================================================
// GENERATE THE ENTIRE DAY'S LEADERBOARD
// Names, scores and appearance times are fixed for the day.
// ======================================================

function generateDailyBots(daySeed) {
  const random = createRandom(daySeed);

  // Remove duplicate usernames and empty entries.
  const availableNames = [
    ...new Set(
      botNames
        .map(name => name.trim())
        .filter(name => name.length > 0)
    )
  ];

  const dailyBots = [];

  for (const window of botSchedule) {
    const availableMinutes = [];

    // Create a list of possible appearance times.
    for (
      let minute = window.start;
      minute < window.end;
      minute++
    ) {
      availableMinutes.push(minute);
    }

    for (let i = 0; i < window.count; i++) {
      if (
        availableNames.length === 0 ||
        availableMinutes.length === 0
      ) {
        break;
      }

      // Select a random unused username.
      const nameIndex = Math.floor(
        random() * availableNames.length
      );

      const username = availableNames.splice(
        nameIndex,
        1
      )[0];

      // Generate a fixed daily score.
      const score =
        minimumBotScore +
        Math.floor(
          random() *
          (maximumBotScore - minimumBotScore + 1)
        );

      // Select a random unused appearance time.
      const minuteIndex = Math.floor(
        random() * availableMinutes.length
      );

      const appearanceMinute = availableMinutes.splice(
        minuteIndex,
        1
      )[0];

      dailyBots.push({
        username,
        score,
        appearanceMinute,
        isBot: true
      });
    }
  }

  // Arrange by appearance time.
  dailyBots.sort(
    (a, b) => a.appearanceMinute - b.appearanceMinute
  );

  return dailyBots;
}

// ======================================================
// START LEADERBOARD
// ======================================================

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
    "This leaderboard includes computer-generated challenge scores alongside player submissions.";

  leaderboardList.replaceChildren(status, list, note);

  let displayedDay = "";
  let playerScores = [];
  let dailyBots = [];
  let visibleBots = [];
  let stopListening;
  let loadingPlayers = true;
  let loadingError = false;

  // ======================================================
  // RENDER ONE COMBINED LEADERBOARD
  // ======================================================

  function renderLeaderboard() {
    const scores = [
      ...playerScores,
      ...visibleBots
    ];

    scores.sort((a, b) => {
      // Highest score first.
      if (b.score !== a.score) {
        return b.score - a.score;
      }

      // Real players take priority on equal scores.
      if (a.isBot !== b.isBot) {
        return a.isBot ? 1 : -1;
      }

      // Preserve existing order for other ties.
      return 0;
    });

    const rows = document.createDocumentFragment();

    for (const entry of scores) {
      const row = document.createElement("li");
      const username = document.createElement("strong");

      username.textContent = entry.username || "Player";

      row.append(username, ` — ${entry.score}`);

      rows.append(row);
    }

    list.replaceChildren(rows);

    if (loadingError) {
      status.textContent =
        "Couldn’t load player scores. Reload to try again.";

      status.hidden = false;
    } else if (loadingPlayers) {
      status.textContent = "Loading player scores…";
      status.hidden = false;
    } else if (scores.length === 0) {
      status.textContent =
        "No scores yet today. Be the first to play!";

      status.hidden = false;
    } else {
      status.textContent = "";
      status.hidden = true;
    }

    note.hidden = visibleBots.length === 0;
  }

  // ======================================================
  // LISTEN FOR REAL PLAYER SCORES
  // ======================================================

  function listenForPlayerScores(todayId) {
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
      orderBy("score", "desc")
    );

    stopListening = onSnapshot(
      scoresQuery,

      (snapshot) => {
        if (displayedDay !== todayId) return;

        playerScores = snapshot.docs
          .map((scoreDoc) => {
            const data = scoreDoc.data();

            return {
              username: data.username || "Player",
              score: Number(data.score),
              isBot: false
            };
          })
          .filter(entry => Number.isFinite(entry.score));

        loadingPlayers = false;
        loadingError = false;

        renderLeaderboard();
      },

      (error) => {
        if (displayedDay !== todayId) return;

        console.error(
          "Error loading player scores:",
          error
        );

        loadingPlayers = false;
        loadingError = true;

        renderLeaderboard();
      }
    );
  }

  // ======================================================
  // CHECK FOR NEW BOT APPEARANCES
  // Existing bots remain visible throughout the day.
  // ======================================================

  function refreshLeaderboard() {
    const now = new Date();
    const todayId = getTodayId(now);

    const minuteOfDay =
      now.getHours() * 60 + now.getMinutes();

    const dayChanged = todayId !== displayedDay;

    // Generate a fresh leaderboard at midnight.
    if (dayChanged) {
      stopListening?.();

      displayedDay = todayId;

      playerScores = [];
      visibleBots = [];

      loadingPlayers = true;
      loadingError = false;

      const daySeed = Number(
        todayId.replaceAll("-", "")
      );

      dailyBots = generateDailyBots(daySeed);

      listenForPlayerScores(todayId);
    }

    const previousBotCount = visibleBots.length;

    // Add every scheduled bot whose appearance time has passed.
    while (visibleBots.length < dailyBots.length) {
      const nextBot = dailyBots[visibleBots.length];

      if (nextBot.appearanceMinute > minuteOfDay) {
        break;
      }

      visibleBots.push(nextBot);
    }

    // Only redraw when something has changed.
    if (
      dayChanged ||
      visibleBots.length !== previousBotCount
    ) {
      renderLeaderboard();
    }
  }

  // ======================================================
  // INITIAL LOAD AND AUTOMATIC REFRESH
  // ======================================================

  refreshLeaderboard();

  // Check for new appearances and midnight every 15 seconds.
  window.setInterval(refreshLeaderboard, 15000);

  // Refresh when returning to the browser tab.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshLeaderboard();
    }
  });

  // Refresh when returning from another page.
  window.addEventListener("pageshow", () => {
    refreshLeaderboard();
  });
}

startLeaderboard();