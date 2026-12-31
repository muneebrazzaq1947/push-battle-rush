/*
  game.js — Push Battle Rush core engine
  A 3-lane endless-runner "crowd" game.
*/

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W, H;
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const LANE_COUNT = 3;
  const LANE_W = () => W / LANE_COUNT;
  const laneX = (lane) => LANE_W() * lane + LANE_W() / 2;

  const SAVE_KEY = 'pushBattleRush_progress_v1';
  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { unlockedLevel: 1, completed: {} };
  }
  function saveProgress(p) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch (e) {}
  }
  let progress = loadProgress();

  const screens = {
    menu: document.getElementById('menuScreen'),
    levels: document.getElementById('levelsScreen'),
    pause: document.getElementById('pauseScreen'),
    win: document.getElementById('winScreen'),
    lose: document.getElementById('loseScreen'),
  };
  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (name) screens[name].classList.add('active');
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.style.opacity = 1;
    t.style.transform = 'translate(-50%,-60%)';
    t.style.transition = 'none';
    requestAnimationFrame(() => {
      t.style.transition = 'all .9s ease-out';
      t.style.opacity = 0;
      t.style.transform = 'translate(-50%,-90%)';
    });
  }

  function buildLevelGrid() {
    const grid = document.getElementById('levelGrid');
    grid.innerHTML = '';
    ALL_LEVELS_META.forEach(meta => {
      const cell = document.createElement('div');
      const n = meta.levelNum;
      const locked = n > progress.unlockedLevel;
      cell.className = 'levelCell' + (progress.completed[n] ? ' done' : '') + (locked ? ' locked' : '');
      cell.textContent = n;
      if (!locked) {
        cell.style.cursor = 'pointer';
        cell.addEventListener('click', () => startLevel(n));
      }
      grid.appendChild(cell);
    });
  }

  let state = null;
  let rafId = null;
  let lastTime = 0;

  function startLevel(levelNum) {
    const def = generateLevel(levelNum);
    state = {
      def,
      playerLane: 1,
      crowd: def.startingCrowd,
      distance: 0,
      segIndex: 0,
      segProgress: 0,
      totalSegDistance: def.segments.length + 2,
      running: true,
      paused: false,
      inBossFight: false,
      bossCrowd: def.bossCrowd,
      pushPos: 0,
      ended: false,
      floaters: [],
    };
    document.getElementById('levelLabel').textContent = levelNum;
    document.getElementById('progressBarFill').style.width = '0%';
    showScreen(null);
    lastTime = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function endLevel(won) {
    state.running = false;
    if (won) {
      progress.completed[state.def.levelNum] = true;
      progress.unlockedLevel = Math.max(progress.unlockedLevel, state.def.levelNum + 1);
      saveProgress(progress);
      document.getElementById('winLevelText').textContent = `لیول ${state.def.levelNum} مکمل — ہجوم: ${Math.floor(state.crowd)}`;
      showScreen('win');
    } else {
      showScreen('lose');
    }
  }

  let touchStartX = null;
  canvas.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (touchStartX === null || !state || state.paused || !state.running) return;
    const dx = e.touches[0].clientX - touchStartX;
    if (Math.abs(dx) > 40) {
      movePlayer(dx > 0 ? 1 : -1);
      touchStartX = e.touches[0].clientX;
    }
  }, { passive: true });
  canvas.addEventListener('click', e => {
    if (!state || state.paused || !state.running) return;
    const half = W / 2;
    movePlayer(e.clientX > half ? 1 : -1);
  });

  function movePlayer(dir) {
    if (state.inBossFight) return;
    state.playerLane = Math.max(0, Math.min(LANE_COUNT - 1, state.playerLane + dir));
  }

  function update(dt) {
    if (!state || state.paused || !state.running) return;
    const def = state.def;

    if (!state.inBossFight) {
      const advance = def.speed * dt;
      state.segProgress += advance;
      state.distance += advance;

      const pct = Math.min(100, (state.distance / (state.totalSegDistance * 10)) * 100);
      document.getElementById('progressBarFill').style.width = pct + '%';

      if (state.segProgress >= 10) {
        state.segProgress = 0;
        resolveSegment();
      }

      if (state.segIndex >= def.segments.length) {
        state.inBossFight = true;
      }
    } else {
      const playerPower = state.crowd;
      const bossPower = state.bossCrowd;
      const total = playerPower + bossPower;
      const targetPos = (bossPower - playerPower) / total;
      state.pushPos += (targetPos - state.pushPos) * dt * 1.5;
      state.crowd -= dt * 2;
      state.bossCrowd -= dt * 2;

      if (state.pushPos < -0.85) {
        state.ended = true;
        endLevel(true);
      } else if (state.pushPos > 0.85 || state.crowd <= 0) {
        state.ended = true;
        endLevel(false);
      }
    }

    state.floaters.forEach(f => { f.y -= dt * 40; f.life -= dt; });
    state.floaters = state.floaters.filter(f => f.life > 0);
  }

  function resolveSegment() {
    const def = state.def;
    const seg = def.segments[state.segIndex];
    state.segIndex++;
    if (!seg) return;

    const sameLane = (seg.lane === undefined) || (seg.lane === state.playerLane);

    if (seg.type === 'multiply') {
      if (sameLane) {
        if (seg.kind === 'mult') {
          state.crowd = Math.max(1, Math.floor(state.crowd * seg.value));
          addFloater(`x${seg.value}`, '#4ad1ff');
        } else {
          state.crowd += seg.value;
          addFloater(`+${seg.value}`, '#4ad1ff');
        }
      }
    } else if (seg.type === 'enemyWave') {
      if (sameLane) {
        if (state.crowd > seg.count) {
          state.crowd -= Math.floor(seg.count * 0.4);
          addFloater(`-${Math.floor(seg.count * 0.4)}`, '#ff5a5a');
        } else {
          endLevel(false);
        }
      }
    } else if (seg.type === 'gap') {
      if (seg.safeLane !== state.playerLane) {
        state.crowd = Math.max(1, Math.floor(state.crowd * 0.7));
        addFloater('-30%', '#ff5a5a');
      }
    }
  }

  function addFloater(text, color) {
    state.floaters.push({ text, color, x: laneX(state.playerLane), y: H * 0.65, life: 1 });
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#8a2d2d';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i < LANE_COUNT; i++) {
      ctx.beginPath();
      ctx.moveTo(LANE_W() * i, 0);
      ctx.lineTo(LANE_W() * i, H);
      ctx.stroke();
    }

    if (!state) return;

    if (!state.inBossFight) {
      drawCrowd(laneX(state.playerLane), H * 0.72, state.crowd, '#4ad1ff');
    } else {
      const midY = H * 0.4;
      ctx.fillStyle = '#ffcf40';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('پش بیٹل!', W / 2, midY - 80);

      const barW = W * 0.8;
      const barX = W * 0.1;
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.fillRect(barX, midY, barW, 24);
      const markerX = barX + barW / 2 + state.pushPos * (barW / 2);
      ctx.fillStyle = '#ffcf40';
      ctx.fillRect(markerX - 4, midY - 6, 8, 36);

      drawCrowd(W * 0.28, midY + 120, state.crowd, '#4ad1ff');
      drawCrowd(W * 0.72, midY + 120, state.bossCrowd, '#ff5a5a');
    }

    state.floaters.forEach(f => {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    });

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(Math.floor(state.crowd), laneX(state.playerLane), H * 0.72 + 50);
  }

  function drawCrowd(cx, cy, count, color) {
    const n = Math.min(60, Math.max(1, Math.floor(Math.sqrt(count) * 2)));
    const cols = Math.ceil(Math.sqrt(n));
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ox = (col - cols / 2) * 14;
      const oy = (row - cols / 2) * 14;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    if (state && state.running) {
      rafId = requestAnimationFrame(loop);
    }
  }

  document.getElementById('playBtn').addEventListener('click', () => {
    startLevel(progress.unlockedLevel || 1);
  });
  document.getElementById('levelsBtn').addEventListener('click', () => {
    buildLevelGrid();
    showScreen('levels');
  });
  document.getElementById('backFromLevels').addEventListener('click', () => showScreen('menu'));

  document.getElementById('pauseBtn').addEventListener('click', () => {
    if (!state) return;
    state.paused = true;
    showScreen('pause');
  });
  document.getElementById('resumeBtn').addEventListener('click', () => {
    state.paused = false;
    lastTime = performance.now();
    showScreen(null);
  });
  document.getElementById('restartBtn').addEventListener('click', () => {
    startLevel(state.def.levelNum);
  });
  document.getElementById('menuFromPause').addEventListener('click', () => {
    state.running = false;
    showScreen('menu');
  });

  document.getElementById('nextLevelBtn').addEventListener('click', () => {
    const next = Math.min(TOTAL_LEVELS, state.def.levelNum + 1);
    startLevel(next);
  });
  document.getElementById('menuFromWin').addEventListener('click', () => showScreen('menu'));

  document.getElementById('retryBtn').addEventListener('click', () => startLevel(state.def.levelNum));
  document.getElementById('menuFromLose').addEventListener('click', () => showScreen('menu'));

  showScreen('menu');
})();
