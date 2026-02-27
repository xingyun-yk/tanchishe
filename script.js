const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const difficultyEl = document.getElementById("difficulty");
const skinEl = document.getElementById("skin");
const startBtn = document.getElementById("startBtn");
const overlay = document.getElementById("overlay");
const messageEl = document.getElementById("message");

const GRID_SIZE = 24;
const CELL_SIZE = canvas.width / GRID_SIZE;
const STORAGE_KEY = "snake_best_score";

const SPEED_MAP = {
  easy: 170,
  normal: 120,
  hard: 80,
};

const SKINS = {
  classic: {
    head: "#1d5fbe",
    body: "#2f80ed",
    bodyAlt: "#4c97f2",
    fruit: "#ff6b88",
    fruitLeaf: "#3fa63f",
    radius: 6,
  },
  neon: {
    head: "#00f5d4",
    body: "#00bbf9",
    bodyAlt: "#3a86ff",
    fruit: "#ff006e",
    fruitLeaf: "#c4ff00",
    radius: 5,
  },
  mint: {
    head: "#0f766e",
    body: "#14b8a6",
    bodyAlt: "#5eead4",
    fruit: "#fb7185",
    fruitLeaf: "#16a34a",
    radius: 8,
  },
  sunset: {
    head: "#d9480f",
    body: "#f97316",
    bodyAlt: "#fb923c",
    fruit: "#7c3aed",
    fruitLeaf: "#22c55e",
    radius: 7,
  },
};

let snake = [];
let fruit = { x: 8, y: 8 };
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
let gameTimer = null;
let isRunning = false;
let isPaused = false;

bestScoreEl.textContent = bestScore;

document.addEventListener("keydown", handleKeydown);
startBtn.addEventListener("click", startGame);
skinEl.addEventListener("change", render);

showOverlay("点击“开始游戏”开始");
render();

function startGame() {
  const speed = SPEED_MAP[difficultyEl.value] || SPEED_MAP.normal;

  snake = [
    { x: 5, y: 12 },
    { x: 4, y: 12 },
    { x: 3, y: 12 },
  ];

  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  scoreEl.textContent = score;
  fruit = spawnFruit();
  isPaused = false;

  if (gameTimer) {
    clearInterval(gameTimer);
  }

  isRunning = true;
  hideOverlay();
  gameTimer = setInterval(gameLoop, speed);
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

  if (isWallCollision(nextHead) || isSelfCollision(nextHead)) {
    gameOver();
    return;
  }

  snake.unshift(nextHead);

  if (nextHead.x === fruit.x && nextHead.y === fruit.y) {
    score += 1;
    scoreEl.textContent = score;
    fruit = spawnFruit();
    updateBestScore();
  } else {
    snake.pop();
  }

  render();
}

function isWallCollision(pos) {
  return pos.x < 0 || pos.x >= GRID_SIZE || pos.y < 0 || pos.y >= GRID_SIZE;
}

function isSelfCollision(nextHead) {
  return snake.some((part) => part.x === nextHead.x && part.y === nextHead.y);
}

function spawnFruit() {
  let point;

  do {
    point = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  } while (snake.some((part) => part.x === point.x && part.y === point.y));

  return point;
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

  const isReverse =
    newDirection.x === -direction.x && newDirection.y === -direction.y;

  if (!isReverse) {
    nextDirection = newDirection;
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

function gameOver() {
  isRunning = false;
  isPaused = false;

  if (gameTimer) {
    clearInterval(gameTimer);
    gameTimer = null;
  }

  showOverlay(`游戏结束！得分：${score}。点击“开始游戏”再来一局`);
}

function updateBestScore() {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(STORAGE_KEY, String(bestScore));
    bestScoreEl.textContent = bestScore;
  }
}

function getSkin() {
  return SKINS[skinEl.value] || SKINS.classic;
}

function render() {
  drawBoard();
  drawFruit();
  drawSnake();
}

function drawBoard() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const even = (x + y) % 2 === 0;
      ctx.fillStyle = even ? "#f4fbff" : "#e8f4ff";
      ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }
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

function drawFruit() {
  const skin = getSkin();
  const cx = fruit.x * CELL_SIZE + CELL_SIZE / 2;
  const cy = fruit.y * CELL_SIZE + CELL_SIZE / 2;
  const r = CELL_SIZE * 0.32;

  ctx.beginPath();
  ctx.fillStyle = skin.fruit;
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.strokeStyle = skin.fruitLeaf;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, cy - r + 2);
  ctx.lineTo(cx + 4, cy - r - 6);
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
