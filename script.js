const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const coinCountEl = document.getElementById("coinCount");
const difficultyEl = document.getElementById("difficulty");
const skinEl = document.getElementById("skin");
const bgThemeEl = document.getElementById("bgTheme");
const startBtn = document.getElementById("startBtn");
const centerStartBtn = document.getElementById("centerStartBtn");
const overlay = document.getElementById("overlay");
const messageEl = document.getElementById("message");

const GRID_SIZE = 24;
const CELL_SIZE = canvas.width / GRID_SIZE;
const BEST_SCORE_STORAGE_KEY = "snake_best_scores_by_difficulty";

const SPEED_MAP = {
  easy: 170,
  normal: 120,
  hard: 80,
  hell: 70,
};

const BOOST_MULTIPLIER = 0.65;
const COIN_SPAWN_RATE = 0.1;

const SKINS = {
  classic: { head: "#1d5fbe", body: "#2f80ed", bodyAlt: "#4c97f2", radius: 6 },
  neon: { head: "#00f5d4", body: "#00bbf9", bodyAlt: "#3a86ff", radius: 5 },
  mint: { head: "#0f766e", body: "#14b8a6", bodyAlt: "#5eead4", radius: 8 },
  sunset: { head: "#d9480f", body: "#f97316", bodyAlt: "#fb923c", radius: 7 },
};

const BG_THEMES = {
  ocean: { a: "#f4fbff", b: "#e8f4ff" },
  mint: { a: "#ecfff7", b: "#dcfce7" },
  sunset: { a: "#fff7ed", b: "#ffedd5" },
  night: { a: "#0f172a", b: "#1e293b" },
};

const FRUIT_TYPES = [
  { type: "apple", color: "#ff4d6d", leaf: "#2f9e44" },
  { type: "orange", color: "#ff922b", leaf: "#2b8a3e" },
  { type: "grape", color: "#845ef7", leaf: "#2f9e44" },
  { type: "berry", color: "#f06595", leaf: "#2b8a3e" },
];

const HELL_CONFIG = {
  cycleSteps: 22,
  warningSteps: 6,
  activeSteps: 16,
  count: 7,
};

let snake = [];
let item = { x: 8, y: 8, kind: "fruit", type: "apple", color: "#ff4d6d", leaf: "#2f9e44" };
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };
let score = 0;
let coins = 0;
let revivedUsed = false;
let bestScores = loadBestScores();
let gameTimer = null;
let isRunning = false;
let isPaused = false;
let boostActive = false;
let lockedSkinKey = skinEl.value || "classic";

let obstacleState = "none";
let obstaclePositions = [];
let obstacleCounter = HELL_CONFIG.cycleSteps;

bestScoreEl.textContent = getBestScoreForCurrentDifficulty();
coinCountEl.textContent = coins;

document.addEventListener("keydown", handleKeydown);
document.addEventListener("keyup", handleKeyup);
startBtn.addEventListener("click", startGame);
centerStartBtn.addEventListener("click", startGame);
skinEl.addEventListener("change", () => {
  if (!isRunning) {
    render();
  }
});
bgThemeEl.addEventListener("change", render);
difficultyEl.addEventListener("change", () => {
  if (!isRunning) {
    bestScoreEl.textContent = getBestScoreForCurrentDifficulty();
  }
});

showOverlay("点击中间按钮或上方按钮开始");
render();

function startGame() {
  snake = [
    { x: 5, y: 12 },
    { x: 4, y: 12 },
    { x: 3, y: 12 },
  ];

  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  coins = 0;
  revivedUsed = false;
  scoreEl.textContent = score;
  coinCountEl.textContent = coins;
  bestScoreEl.textContent = getBestScoreForCurrentDifficulty();
  item = spawnItem();
  isPaused = false;
  boostActive = false;

  lockedSkinKey = skinEl.value || "classic";
  skinEl.disabled = true;
  difficultyEl.disabled = true;
  centerStartBtn.classList.add("hidden");

  obstacleState = "none";
  obstaclePositions = [];
  obstacleCounter = HELL_CONFIG.cycleSteps;

  isRunning = true;
  restartLoop();
  hideOverlay();
  render();
}

function gameLoop() {
  if (!isRunning || isPaused) {
    return;
  }

  direction = nextDirection;

  const head = snake[0];
  const nextHead = {
    x: head.x + direction.x,
    y: head.y + direction.y,
  };

  if (isWallCollision(nextHead) || isSelfCollision(nextHead) || isObstacleCollision(nextHead)) {
    handleDeath();
    return;
  }

  snake.unshift(nextHead);

  if (nextHead.x === item.x && nextHead.y === item.y) {
    if (item.kind === "coin") {
      coins += 1;
      coinCountEl.textContent = coins;
      snake.pop();
    } else {
      score += 1;
      scoreEl.textContent = score;
      updateBestScore();
    }

    item = spawnItem();
  } else {
    snake.pop();
  }

  updateHellObstacles();
  render();
}

function restartLoop() {
  if (gameTimer) {
    clearInterval(gameTimer);
  }

  const baseSpeed = SPEED_MAP[difficultyEl.value] || SPEED_MAP.normal;
  const interval = boostActive ? Math.max(35, Math.floor(baseSpeed * BOOST_MULTIPLIER)) : baseSpeed;
  gameTimer = setInterval(gameLoop, interval);
}

function isWallCollision(pos) {
  return pos.x < 0 || pos.x >= GRID_SIZE || pos.y < 0 || pos.y >= GRID_SIZE;
}

function isSelfCollision(nextHead) {
  return snake.some((part) => part.x === nextHead.x && part.y === nextHead.y);
}

function isObstacleCollision(pos) {
  if (obstacleState !== "active") {
    return false;
  }

  return obstaclePositions.some((block) => block.x === pos.x && block.y === pos.y);
}

function spawnItem() {
  let point;

  do {
    point = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  } while (isCellOccupied(point.x, point.y));

  if (Math.random() < COIN_SPAWN_RATE) {
    return {
      ...point,
      kind: "coin",
      color: "#f7c948",
      ring: "#e09f1f",
    };
  }

  const pickedFruit = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];

  return {
    ...point,
    kind: "fruit",
    type: pickedFruit.type,
    color: pickedFruit.color,
    leaf: pickedFruit.leaf,
  };
}

function isCellOccupied(x, y) {
  const onSnake = snake.some((part) => part.x === x && part.y === y);
  const onObstacle = obstaclePositions.some((part) => part.x === x && part.y === y);
  return onSnake || onObstacle;
}

function handleKeydown(event) {
  const key = event.key.toLowerCase();

  if (key === " ") {
    event.preventDefault();
    togglePause();
    return;
  }

  const map = {
    arrowup: { x: 0, y: -1 },
    w: { x: 0, y: -1 },
    arrowdown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },
    arrowleft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },
    arrowright: { x: 1, y: 0 },
    d: { x: 1, y: 0 },
  };

  const newDirection = map[key];

  if (!newDirection || !isRunning || isPaused) {
    return;
  }

  if (!boostActive && !event.repeat) {
    boostActive = true;
    restartLoop();
  }

  const isReverse =
    newDirection.x === -direction.x && newDirection.y === -direction.y;

  if (!isReverse) {
    nextDirection = newDirection;
  }
}

function handleKeyup(event) {
  const key = event.key.toLowerCase();
  const moveKeys = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"];

  if (!moveKeys.includes(key)) {
    return;
  }

  if (boostActive) {
    boostActive = false;
    if (isRunning && !isPaused) {
      restartLoop();
    }
  }
}

function togglePause() {
  if (!isRunning) {
    return;
  }

  isPaused = !isPaused;

  if (isPaused) {
    showOverlay("游戏暂停中，按空格继续");
  } else {
    hideOverlay();
  }
}

function updateHellObstacles() {
  if (difficultyEl.value !== "hell") {
    obstacleState = "none";
    obstaclePositions = [];
    obstacleCounter = HELL_CONFIG.cycleSteps;
    return;
  }

  obstacleCounter -= 1;

  if (obstacleState === "none" && obstacleCounter <= 0) {
    obstacleState = "warning";
    obstacleCounter = HELL_CONFIG.warningSteps;
    obstaclePositions = generateObstaclePositions(HELL_CONFIG.count);
    return;
  }

  if (obstacleState === "warning" && obstacleCounter <= 0) {
    obstacleState = "active";
    obstacleCounter = HELL_CONFIG.activeSteps;

    if (snake.some((part) => obstaclePositions.some((o) => o.x === part.x && o.y === part.y))) {
      obstaclePositions = generateObstaclePositions(HELL_CONFIG.count);
    }

    return;
  }

  if (obstacleState === "active" && obstacleCounter <= 0) {
    obstacleState = "none";
    obstacleCounter = HELL_CONFIG.cycleSteps;
    obstaclePositions = [];
  }
}

function generateObstaclePositions(count) {
  const positions = [];
  const maxTry = 600;
  let tries = 0;

  while (positions.length < count && tries < maxTry) {
    tries += 1;
    const point = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };

    const conflictSnake = snake.some((part) => part.x === point.x && part.y === point.y);
    const conflictItem = item.x === point.x && item.y === point.y;
    const conflictObstacle = positions.some((part) => part.x === point.x && part.y === point.y);

    if (!conflictSnake && !conflictItem && !conflictObstacle) {
      positions.push(point);
    }
  }

  return positions;
}

function handleDeath() {
  if (coins >= 2 && !revivedUsed) {
    coins -= 2;
    coinCountEl.textContent = coins;
    revivedUsed = true;
    revive();
    return;
  }

  gameOver();
}

function revive() {
  const reviveLength = snake.length;
  const baseY = Math.floor(GRID_SIZE / 2);
  const startX = Math.min(GRID_SIZE - 1, Math.max(reviveLength - 1, Math.floor(GRID_SIZE / 2) + 3));

  snake = [];
  for (let i = 0; i < reviveLength; i += 1) {
    const x = startX - i;
    const y = baseY + Math.floor(Math.max(0, i - startX) / GRID_SIZE);
    snake.push({ x: Math.max(0, x % GRID_SIZE), y: Math.min(GRID_SIZE - 1, y) });
  }

  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };

  if (difficultyEl.value === "hell") {
    obstacleState = "none";
    obstaclePositions = [];
    obstacleCounter = HELL_CONFIG.cycleSteps;
  }

  if (isCellOccupied(item.x, item.y)) {
    item = spawnItem();
  }

  showOverlay("已消耗 2 金币复活！（长度保留）");
  render();

  setTimeout(() => {
    if (isRunning && !isPaused) {
      hideOverlay();
    }
  }, 700);
}

function gameOver() {
  isRunning = false;
  isPaused = false;
  boostActive = false;
  skinEl.disabled = false;
  difficultyEl.disabled = false;
  centerStartBtn.classList.remove("hidden");

  if (gameTimer) {
    clearInterval(gameTimer);
    gameTimer = null;
  }

  showOverlay(`游戏结束！得分：${score}。点击中间按钮或上方按钮再来一局`);
}

function loadBestScores() {
  const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);

  if (!raw) {
    return { easy: 0, normal: 0, hard: 0, hell: 0 };
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      easy: Number(parsed.easy || 0),
      normal: Number(parsed.normal || 0),
      hard: Number(parsed.hard || 0),
      hell: Number(parsed.hell || 0),
    };
  } catch {
    return { easy: 0, normal: 0, hard: 0, hell: 0 };
  }
}

function getBestScoreForCurrentDifficulty() {
  return bestScores[difficultyEl.value] || 0;
}

function updateBestScore() {
  const mode = difficultyEl.value;
  const best = bestScores[mode] || 0;

  if (score > best) {
    bestScores[mode] = score;
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, JSON.stringify(bestScores));
    bestScoreEl.textContent = score;
  }
}

function getSkin() {
  const key = isRunning ? lockedSkinKey : skinEl.value;
  return SKINS[key] || SKINS.classic;
}

function getBgTheme() {
  return BG_THEMES[bgThemeEl.value] || BG_THEMES.ocean;
}

function render() {
  drawBoard();
  drawHellObstacles();
  drawItem();
  drawSnake();
}

function drawBoard() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const bg = getBgTheme();

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const even = (x + y) % 2 === 0;
      ctx.fillStyle = even ? bg.a : bg.b;
      ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }
}

function drawHellObstacles() {
  if (!obstaclePositions.length) {
    return;
  }

  const warningBlink = Math.floor(Date.now() / 130) % 2 === 0;

  obstaclePositions.forEach((part) => {
    const px = part.x * CELL_SIZE;
    const py = part.y * CELL_SIZE;

    if (obstacleState === "warning") {
      ctx.fillStyle = warningBlink ? "rgba(255, 193, 7, 0.88)" : "rgba(255, 193, 7, 0.45)";
      roundRect(px + 3, py + 3, CELL_SIZE - 6, CELL_SIZE - 6, 6);
      ctx.fill();
      return;
    }

    if (obstacleState === "active") {
      ctx.fillStyle = "#374151";
      roundRect(px + 2, py + 2, CELL_SIZE - 4, CELL_SIZE - 4, 5);
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 5, py + 5, CELL_SIZE - 10, CELL_SIZE - 10);
    }
  });
}

function drawSnake() {
  const skin = getSkin();

  snake.forEach((part, index) => {
    const px = part.x * CELL_SIZE;
    const py = part.y * CELL_SIZE;

    if (index === 0) {
      ctx.fillStyle = skin.head;
    } else {
      ctx.fillStyle = index % 2 === 0 ? skin.body : skin.bodyAlt;
    }

    roundRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2, skin.radius);
    ctx.fill();

    if (index === 0) {
      drawSnakeEyes(px, py);
    }
  });
}

function drawSnakeEyes(px, py) {
  const eyeRadius = Math.max(2, CELL_SIZE * 0.09);
  const eyeOffset = CELL_SIZE * 0.24;

  ctx.beginPath();
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.arc(px + eyeOffset, py + eyeOffset, eyeRadius, 0, Math.PI * 2);
  ctx.arc(px + CELL_SIZE - eyeOffset, py + eyeOffset, eyeRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawItem() {
  if (item.kind === "coin") {
    drawCoin();
    return;
  }

  drawFruit();
}

function drawCoin() {
  const cx = item.x * CELL_SIZE + CELL_SIZE / 2;
  const cy = item.y * CELL_SIZE + CELL_SIZE / 2;
  const r = CELL_SIZE * 0.28;

  ctx.beginPath();
  ctx.fillStyle = item.color;
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.strokeStyle = item.ring;
  ctx.lineWidth = 2;
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawFruit() {
  const cx = item.x * CELL_SIZE + CELL_SIZE / 2;
  const cy = item.y * CELL_SIZE + CELL_SIZE / 2;
  const r = CELL_SIZE * 0.3;

  if (item.type === "grape") {
    drawGrape(cx, cy, r);
    return;
  }

  if (item.type === "orange") {
    drawOrange(cx, cy, r);
    return;
  }

  if (item.type === "berry") {
    drawBerry(cx, cy, r);
    return;
  }

  drawApple(cx, cy, r);
}

function drawApple(cx, cy, r) {
  ctx.beginPath();
  ctx.fillStyle = item.color;
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.strokeStyle = item.leaf;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, cy - r + 2);
  ctx.lineTo(cx + 4, cy - r - 6);
  ctx.stroke();
}

function drawOrange(cx, cy, r) {
  ctx.beginPath();
  ctx.fillStyle = item.color;
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1.3;
  ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = item.leaf;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, cy - r + 2);
  ctx.lineTo(cx + 2, cy - r - 5);
  ctx.stroke();
}

function drawGrape(cx, cy, r) {
  const bunch = [
    [-0.35, 0],
    [0.35, 0],
    [0, 0.32],
    [-0.18, 0.65],
    [0.18, 0.65],
  ];

  ctx.fillStyle = item.color;
  bunch.forEach(([ox, oy]) => {
    ctx.beginPath();
    ctx.arc(cx + ox * CELL_SIZE * 0.5, cy + oy * CELL_SIZE * 0.45, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.beginPath();
  ctx.strokeStyle = item.leaf;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, cy - r - 1);
  ctx.lineTo(cx + 5, cy - r - 6);
  ctx.stroke();
}

function drawBerry(cx, cy, r) {
  const top = cy - r * 0.15;

  ctx.beginPath();
  ctx.fillStyle = item.color;
  ctx.moveTo(cx, top - r * 0.9);
  ctx.quadraticCurveTo(cx + r, top - r * 0.3, cx + r * 0.7, top + r * 0.7);
  ctx.quadraticCurveTo(cx, top + r * 1.2, cx - r * 0.7, top + r * 0.7);
  ctx.quadraticCurveTo(cx - r, top - r * 0.3, cx, top - r * 0.9);
  ctx.fill();

  ctx.beginPath();
  ctx.strokeStyle = item.leaf;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, top - r);
  ctx.lineTo(cx + 3, top - r - 6);
  ctx.stroke();
}

function roundRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function showOverlay(text) {
  messageEl.textContent = text;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}
