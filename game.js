const state = {
  round: 1,
  player: 0,
  ai: 0,
  phase: "player",
  busy: false,
  history: [],
  pendingAiShot: null
};

const positions = {
  "top-left": { x: -0.2, y: -0.68, column: 0, row: 0 },
  "top-center": { x: 0, y: -0.7, column: 1, row: 0 },
  "top-right": { x: 0.2, y: -0.68, column: 2, row: 0 },
  "middle-left": { x: -0.2, y: -0.47, column: 0, row: 1 },
  "middle-center": { x: 0, y: -0.48, column: 1, row: 1 },
  "middle-right": { x: 0.2, y: -0.47, column: 2, row: 1 },
  "bottom-left": { x: -0.2, y: -0.26, column: 0, row: 2 },
  "bottom-center": { x: 0, y: -0.27, column: 1, row: 2 },
  "bottom-right": { x: 0.2, y: -0.26, column: 2, row: 2 }
};

const stadium = document.querySelector("#stadium");
const ball = document.querySelector("#ball");
const ballShadow = document.querySelector("#ballShadow");
const keeper = document.querySelector("#keeper");
const buttons = [...document.querySelectorAll(".aim-button")];
const banner = document.querySelector("#resultBanner");
const resultLabel = document.querySelector("#resultLabel");
const resultDetail = document.querySelector("#resultDetail");
const turnLabel = document.querySelector("#turnLabel");
const turnHint = document.querySelector("#turnHint");
const playerScore = document.querySelector("#playerScore");
const aiScore = document.querySelector("#aiScore");
const roundNumber = document.querySelector("#roundNumber");
const playAgain = document.querySelector("#playAgain");

function setButtons(enabled) {
  buttons.forEach((button) => {
    button.disabled = !enabled;
    const direction = button.dataset.aim.replace("-", " ");
    button.setAttribute("aria-label", `${state.phase === "ai" ? "Dive" : "Shoot"} ${direction}`);
  });
}

function resetScene() {
  ball.style.setProperty("--ball-x", "0px");
  ball.style.setProperty("--ball-y", "0px");
  ball.style.transform = "";
  ballShadow.style.transform = "translate(0, 0) scale(1)";
  keeper.className = "keeper";
  banner.className = "result-banner";
}

function aiPickDirection() {
  const defendedZones = state.history.filter((h) => h.shooter === "ai").map((h) => h.defendedAt);
  const counts = {};
  defendedZones.forEach((aim) => counts[aim] = (counts[aim] || 0) + 1);
  const corners = ["top-left", "top-right", "bottom-left", "bottom-right"];
  const fewestDefended = Math.min(...corners.map((corner) => counts[corner] || 0));
  const options = defendedZones.length
    ? corners.filter((aim) => (counts[aim] || 0) === fewestDefended)
    : corners;
  return options[Math.random() * options.length | 0];
}

function aiKeeperDive(shootAim) {
  const counts = {};
  state.history
    .filter((h) => h.shooter === "player")
    .forEach((h) => counts[h.aim] = (counts[h.aim] || 0) + 1);
  const mostUsed = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (mostUsed && Math.random() < 0.58) {
    return mostUsed[0];
  }
  const directions = Object.keys(positions);
  return directions[Math.random() * directions.length | 0];
}

function diveKeeper(aim) {
  keeper.className = `keeper dive-${aim}`;
}

function animateShot(aim, callback) {
  const pos = positions[aim];
  const x = pos.x * stadium.clientWidth;
  const y = pos.y * stadium.clientHeight;
  ball.style.setProperty("--ball-x", `${x}px`);
  ball.style.setProperty("--ball-y", `${y}px`);
  ballShadow.style.transform = `translate(${x * .55}px, ${y * .18}px) scale(.25)`;
  setTimeout(callback, 720);
}

function showResult(type, label, detail) {
  banner.className = `result-banner show ${type}`;
  resultLabel.textContent = label;
  resultDetail.textContent = detail;
  setTimeout(() => banner.classList.remove("show"), 1100);
}

function resolvePlayerTurn(aim) {
  if (state.busy || state.phase !== "player") return;
  state.busy = true;
  setButtons(false);
  turnLabel.textContent = "SHOT AWAY";
  turnHint.textContent = "Rivo AI is moving";

  const keeperDirection = aiKeeperDive(aim);
  diveKeeper(keeperDirection);

  const saved = keeperDirection === aim && Math.random() < 0.82;
  const miss = !saved && Math.random() < 0.08;

  animateShot(aim, () => {
    if (saved) {
      showResult("saved", "SAVED", "Rivo read it");
      state.history.push({ shooter: "player", aim, result: "saved" });
    } else if (miss) {
      showResult("missed", "MISS", "Off target");
      state.history.push({ shooter: "player", aim, result: "miss" });
    } else {
      state.player++;
      playerScore.textContent = state.player;
      showResult("", "GOAL!", aim.startsWith("top") ? "Top bins" : "Finds the net");
      state.history.push({ shooter: "player", aim, result: "goal" });
    }
    setTimeout(beginAITurn, 1350);
  });
}

function beginAITurn() {
  resetScene();
  state.busy = false;
  state.phase = "ai";
  turnLabel.textContent = "RIVO AI'S TURN";
  turnHint.textContent = "Choose where to dive";
  playAgain.hidden = true;
  state.pendingAiShot = aiPickDirection();
  setButtons(true);
}

function resolveAITurn(playerDiveAim) {
  if (state.busy || state.phase !== "ai") return;
  state.busy = true;
  setButtons(false);
  const aiShotAim = state.pendingAiShot;
  const shot = positions[aiShotAim];
  const dive = positions[playerDiveAim];
  diveKeeper(playerDiveAim);
  const columnDistance = Math.abs(shot.column - dive.column);
  const rowDistance = Math.abs(shot.row - dive.row);
  const exactRead = columnDistance === 0 && rowDistance === 0;
  const closeRead = columnDistance === 0 && rowDistance === 1;
  const saved = exactRead ? Math.random() < 0.68 : closeRead && Math.random() < 0.18;

  animateShot(aiShotAim, () => {
    if (saved) {
      state.history.push({ shooter: "ai", aim: aiShotAim, defendedAt: playerDiveAim, result: "saved" });
      showResult("saved", "SAVED", exactRead ? "Perfect read" : "Quick reach");
    } else {
      state.ai++;
      aiScore.textContent = state.ai;
      state.history.push({ shooter: "ai", aim: aiShotAim, defendedAt: playerDiveAim, result: "goal" });
      showResult("", "GOAL!", "Rivo finds the net");
    }
    setTimeout(nextRound, 1350);
  });
}

function nextRound() {
  if (state.round >= 5) {
    finishMatch();
    return;
  }
  state.round++;
  roundNumber.textContent = `${state.round} / 5`;
  resetScene();
  state.phase = "player";
  state.busy = false;
  turnLabel.textContent = "YOUR TURN";
  turnHint.textContent = "Choose where to place your shot";
  setButtons(true);
}

function finishMatch() {
  resetScene();
  state.busy = true;
  setButtons(false);
  const won = state.player > state.ai;
  const tied = state.player === state.ai;
  turnLabel.textContent = tied ? "DRAW" : won ? "YOU WIN!" : "RIVO AI WINS";
  turnHint.textContent = `Final score: ${state.player} — ${state.ai}`;
  playAgain.hidden = false;
  showResult(won ? "" : "missed", tied ? "DRAW" : won ? "VICTORY" : "DEFEAT", "Match complete");

  setTimeout(() => {
    turnLabel.textContent = "MATCH COMPLETE";
    turnHint.textContent = "Start a new shootout";
  }, 1700);
}

function startMatch() {
  state.round = 1;
  state.player = 0;
  state.ai = 0;
  state.phase = "player";
  state.busy = false;
  state.history = [];
  state.pendingAiShot = null;
  playerScore.textContent = "0";
  aiScore.textContent = "0";
  roundNumber.textContent = "1 / 5";
  turnLabel.textContent = "YOUR TURN";
  turnHint.textContent = "Choose where to place your shot";
  playAgain.hidden = true;
  resetScene();
  setButtons(true);
}

buttons.forEach((button) => {
  button.addEventListener("click", () => {
    if (state.phase === "player") resolvePlayerTurn(button.dataset.aim);
    if (state.phase === "ai") resolveAITurn(button.dataset.aim);
  });
});
playAgain.addEventListener("click", startMatch);
setButtons(true);
