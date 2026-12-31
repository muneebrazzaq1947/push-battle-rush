/*
  game.js — Push Rush 3D
  Three.js engine: 3-lane runner with 3D car, 3D crowd figures, glowing gates,
  a dark luxury gold/black corridor, and a 3D push-battle finale.
*/

(() => {
  const canvas = document.getElementById('gameCanvas');

  // ---------- renderer / scene / camera ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0b0d);
  scene.fog = new THREE.Fog(0x0b0b0d, 16, 46);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 7, 8);
  camera.lookAt(0, 0, -4);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- lighting ----------
  const hemi = new THREE.HemisphereLight(0xffe9b0, 0x151008, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdfa0, 1.2);
  sun.position.set(5, 12, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
  scene.add(sun);
  const goldRim = new THREE.PointLight(0xffc24d, 1.4, 20);
  goldRim.position.set(0, 3, 4);
  scene.add(goldRim);

  // ---------- constants ----------
  const LANE_COUNT = 3;
  const LANE_WIDTH = 2.6;
  const laneXPos = (lane) => (lane - 1) * LANE_WIDTH;

  // ---------- materials (luxury black + gold palette) ----------
  const matFloor = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.55, metalness: 0.6 });
  const matFloorStripe = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.7, emissive: 0x6b4c10, emissiveIntensity: 0.5 });
  const matWall = new THREE.MeshStandardMaterial({ color: 0x1c1a16, roughness: 0.4, metalness: 0.75 });
  const matWallTrim = new THREE.MeshStandardMaterial({ color: 0xd8ab4f, roughness: 0.25, metalness: 0.9, emissive: 0x3a2808, emissiveIntensity: 0.3 });
  const matCarBody = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.25, metalness: 0.85 });
  const matCarAccent = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.25, metalness: 0.8, emissive: 0x6b4c10, emissiveIntensity: 0.4 });
  const matWheel = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
  const matCrowdGold = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.4, emissive: 0x7a5410, emissiveIntensity: 0.55 });
  const matCrowdRed = new THREE.MeshStandardMaterial({ color: 0xff4d5e, roughness: 0.3, metalness: 0.3, emissive: 0x6b1018, emissiveIntensity: 0.5 });
  const matGateGold = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xb9872f, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.7, transparent: true, opacity: 0.9 });
  const matGateBlue = new THREE.MeshStandardMaterial({ color: 0x17a6ff, emissive: 0x0a5a8f, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.7, transparent: true, opacity: 0.9 });
  const matPush = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.3, metalness: 0.8, emissive: 0x3a1010, emissiveIntensity: 0.3 });

  // ---------- world group (scrolls toward camera) ----------
  const world = new THREE.Group();
  scene.add(world);

  // floor (long corridor strip, tiled)
  const FLOOR_LEN = 400;
  const floorGeo = new THREE.PlaneGeometry(LANE_WIDTH * LANE_COUNT + 1.5, FLOOR_LEN);
  const floor = new THREE.Mesh(floorGeo, matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -FLOOR_LEN / 2 + 20);
  floor.receiveShadow = true;
  world.add(floor);

  // gold lane divider lines
  for (let i = 1; i < LANE_COUNT; i++) {
    const lineGeo = new THREE.BoxGeometry(0.06, 0.02, FLOOR_LEN);
    const line = new THREE.Mesh(lineGeo, matFloorStripe);
    line.position.set(laneXPos(i - 0.5) + LANE_WIDTH / 2, 0.02, -FLOOR_LEN / 2 + 20);
    world.add(line);
  }

  // side walls (repeating black panels with gold trim, luxury style)
  const wallPanels = [];
  function addWallSegment(zBase) {
    const sideOffset = LANE_WIDTH * LANE_COUNT / 2 + 1.1;
    [-1, 1].forEach(side => {
      const grp = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 3.6), matWall);
      panel.position.set(side * (sideOffset + 0.8), 1.4, zBase);
      panel.castShadow = true;
      grp.add(panel);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 3.7), matWallTrim);
      trim.position.set(side * (sideOffset + 0.8), 2.95, zBase);
      grp.add(trim);
      const trimLow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 3.7), matWallTrim);
      trimLow.position.set(side * (sideOffset + 0.8), -0.1, zBase);
      grp.add(trimLow);
      world.add(grp);
      wallPanels.push(grp);
    });
  }
  for (let z = 15; z > -FLOOR_LEN + 15; z -= 3.8) addWallSegment(z);

  // ---------- player car (stylized black + gold luxury 3D) ----------
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.6), matCarBody);
  body.position.y = 0.5;
  body.castShadow = true;
  car.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 1.62), matCarAccent);
  stripe.position.y = 0.72;
  car.add(stripe);
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), matCarAccent);
  cabin.scale.set(1, 0.9, 1.2);
  cabin.position.set(0, 0.95, -0.1);
  cabin.castShadow = true;
  car.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 16);
  const wheelOffsets = [[-0.72, 0.32, 0.55], [0.72, 0.32, 0.55], [-0.72, 0.32, -0.55], [0.72, 0.32, -0.55]];
  const wheels = wheelOffsets.map(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, matWheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    w.castShadow = true;
    car.add(w);
    return w;
  });
  car.position.set(0, 0, 0);
  world.add(car);

  // dust trail particles behind car
  const dustGeo = new THREE.BufferGeometry();
  const DUST_N = 40;
  const dustPositions = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    dustPositions[i * 3] = 0; dustPositions[i * 3 + 1] = -5; dustPositions[i * 3 + 2] = 0;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xffd166, size: 0.16, transparent: true, opacity: 0.5 });
  const dust = new THREE.Points(dustGeo, dustMat);
  world.add(dust);
  let dustTimer = 0;
  const dustLife = [];

  // small humanoid "crowd" figure built from basic primitives (CapsuleGeometry is r142+, so
  // we fake a capsule with a cylinder body + sphere head using only r128-safe geometries)
  function makeCrowdFigure(mat) {
    const grp = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 8), mat);
    bodyM.position.y = 0.17;
    grp.add(bodyM);
    const headM = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat);
    headM.position.y = 0.42;
    grp.add(headM);
    grp.children.forEach(c => { c.castShadow = true; });
    return grp;
  }

  // ---------- crowd (player's followers) ----------
  const crowdGroup = new THREE.Group();
  world.add(crowdGroup);
  function rebuildCrowdVisual(count) {
    crowdGroup.clear();
    const shown = Math.min(80, Math.max(1, Math.round(Math.sqrt(count) * 2.2)));
    const cols = Math.ceil(Math.sqrt(shown));
    for (let i = 0; i < shown; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const m = makeCrowdFigure(matCrowdGold);
      m.position.set((col - cols / 2) * 0.38, 0.4, 1.0 + row * 0.38);
      crowdGroup.add(m);
    }
  }
  rebuildCrowdVisual(5);

  // ---------- gates (3D glowing rings/arches) ----------
  const activeGates = [];
  function spawnGate(seg, zWorld) {
    const grp = new THREE.Group();
    const mat = seg.kind === 'add' ? matGateBlue : matGateGold;

    if (seg.type === 'enemyWave') {
      const n = Math.min(30, Math.max(3, Math.round(Math.sqrt(seg.count) * 1.6)));
      const cols = Math.ceil(Math.sqrt(n));
      for (let i = 0; i < n; i++) {
        const col = i % cols, row = Math.floor(i / cols);
        const m = makeCrowdFigure(matCrowdRed);
        m.position.set((col - cols / 2) * 0.36, 0.4, row * 0.36);
        grp.add(m);
      }
    } else if (seg.type === 'gap') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH - 0.3, 0.08, 1.8), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 }));
      slab.position.set(0, 0.04, 0);
      grp.add(slab);
    } else {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 12, 24), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.9;
      grp.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: mat.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.9;
      grp.add(disc);
    }

    const laneX = seg.lane !== undefined ? laneXPos(seg.lane) : 0;
    grp.position.set(laneX, 0, zWorld);
    world.add(grp);
    activeGates.push({ grp, seg, z: zWorld, resolved: false });
  }

  // ---------- boss (push battle) ----------
  let bossGroup = null;
  function spawnBoss(zWorld, bossCrowdCount) {
    bossGroup = new THREE.Group();
    const pushBlock = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH * LANE_COUNT - 0.4, 1.0, 0.8), matPush);
    pushBlock.position.set(0, 0.5, 0);
    pushBlock.castShadow = true;
    bossGroup.add(pushBlock);

    const n = Math.min(60, Math.max(5, Math.round(Math.sqrt(bossCrowdCount) * 2)));
    const cols = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const m = makeCrowdFigure(matCrowdRed);
      m.position.set((col - cols / 2) * 0.36, 0.4, -1.2 - row * 0.36);
      bossGroup.add(m);
    }
    bossGroup.position.set(0, 0, zWorld);
    world.add(bossGroup);
  }

  // ---------- persistent progress ----------
  const SAVE_KEY = 'pushRush3D_progress_v2';
  function loadProgress() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) return JSON.parse(raw); } catch (e) {}
    return { unlockedLevel: 1, completed: {} };
  }
  function saveProgress(p) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch (e) {} }
  let progress = loadProgress();

  // ---------- screens ----------
  const screens = {
    menu: document.getElementById('menuScreen'), levels: document.getElementById('levelsScreen'),
    pause: document.getElementById('pauseScreen'), win: document.getElementById('winScreen'), lose: document.getElementById('loseScreen'),
  };
  function showScreen(name) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    if (name) screens[name].classList.add('active');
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
      if (!locked) { cell.style.cursor = 'pointer'; cell.addEventListener('click', () => startLevel(n)); }
      grid.appendChild(cell);
    });
  }
  function floaterPopup(text, color) {
    const el = document.createElement('div');
    el.className = 'floater';
    el.textContent = text;
    el.style.color = color;
    el.style.left = '50%';
    el.style.top = '55%';
    el.style.transform = 'translate(-50%,-50%)';
    document.body.appendChild(el);
    requestAnimationFrame(() => {
      el.style.top = '40%';
      el.style.opacity = '0';
    });
    setTimeout(() => el.remove(), 950);
  }

  // ---------- game state ----------
  let state = null;
  let clock = new THREE.Clock();

  function clearWorldEntities() {
    activeGates.forEach(g => world.remove(g.grp));
    activeGates.length = 0;
    if (bossGroup) { world.remove(bossGroup); bossGroup = null; }
  }

  function startLevel(levelNum) {
    const def = generateLevel(levelNum);
    clearWorldEntities();

    // reset car & world positions so each level starts clean
    car.position.set(0, 0, 0);
    world.position.set(0, 0, 0);
    camera.position.set(0, 7, 8);

    const GATE_SPACING = 9;
    let z = -14;
    def.segments.forEach(seg => { spawnGate(seg, z); z -= GATE_SPACING; });
    const bossZ = z - 6;
    spawnBoss(bossZ, def.bossCrowd);

    state = {
      def, playerLane: 1, crowd: def.startingCrowd, worldZ: 0,
      bossZ, running: true, paused: false, inBossFight: false,
      bossCrowd: def.bossCrowd, pushPos: 0, ended: false,
      targetX: 0,
    };
    rebuildCrowdVisual(state.crowd);
    document.getElementById('levelLabel').textContent = levelNum;
    document.getElementById('progressBarFill').style.width = '0%';
    document.getElementById('crowdCount').textContent = Math.floor(state.crowd);
    showScreen(null);
    clock.getDelta();
  }

  function endLevel(won) {
    state.running = false;
    if (won) {
      progress.completed[state.def.levelNum] = true;
      progress.unlockedLevel = Math.max(progress.unlockedLevel, state.def.levelNum + 1);
      saveProgress(progress);
      document.getElementById('winLevelText').textContent = `Level ${state.def.levelNum} complete — crowd: ${Math.floor(state.crowd)}`;
      showScreen('win');
    } else {
      showScreen('lose');
    }
  }

  // ---------- input ----------
  let touchStartX = null;
  canvas.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    if (touchStartX === null || !state || state.paused || !state.running) return;
    const dx = e.touches[0].clientX - touchStartX;
    if (Math.abs(dx) > 40) { movePlayer(dx > 0 ? 1 : -1); touchStartX = e.touches[0].clientX; }
  }, { passive: true });
  canvas.addEventListener('click', e => {
    if (!state || state.paused || !state.running) return;
    movePlayer(e.clientX > window.innerWidth / 2 ? 1 : -1);
  });
  function movePlayer(dir) {
    if (state.inBossFight) return;
    state.playerLane = Math.max(0, Math.min(LANE_COUNT - 1, state.playerLane + dir));
    state.targetX = laneXPos(state.playerLane);
  }

  // ---------- gate resolution ----------
  function resolveGate(g) {
    const seg = g.seg;
    const sameLane = (seg.lane === undefined) || (seg.lane === state.playerLane);
    if (seg.type === 'multiply') {
      if (sameLane) {
        if (seg.kind === 'mult') { state.crowd = Math.max(1, Math.floor(state.crowd * seg.value)); floaterPopup(`x${seg.value}`, '#ffd166'); }
        else { state.crowd += seg.value; floaterPopup(`+${seg.value}`, '#17a6ff'); }
      }
    } else if (seg.type === 'enemyWave') {
      if (sameLane) {
        if (state.crowd > seg.count) { state.crowd -= Math.floor(seg.count * 0.4); floaterPopup(`-${Math.floor(seg.count * 0.4)}`, '#ff4d5e'); }
        else { endLevel(false); }
      }
    } else if (seg.type === 'gap') {
      if (seg.safeLane !== state.playerLane) { state.crowd = Math.max(1, Math.floor(state.crowd * 0.7)); floaterPopup('-30%', '#ff4d5e'); }
    }
    rebuildCrowdVisual(state.crowd);
    document.getElementById('crowdCount').textContent = Math.floor(state.crowd);
  }

  // ---------- update ----------
  // IMPORTANT: the car's world-space Z position is (world.position.z + car.position.z).
  // Earlier version only moved `world` and never updated `car.position.z` during the
  // run phase, so the boss-trigger check compared against a value that never changed,
  // and the game never advanced into the boss fight after pressing Play. Fixed below
  // by consistently comparing world-space Z for gates and the boss against the car.
  function update(dt) {
    if (!state || state.paused || !state.running) return;
    const def = state.def;

    // smooth lane change
    car.position.x += (state.targetX - car.position.x) * Math.min(1, dt * 10);
    crowdGroup.position.x = car.position.x;

    if (!state.inBossFight) {
      const speed = def.speed * dt;
      state.worldZ += speed;
      world.position.z = state.worldZ;

      // gate's world-space z is (gate.z + state.worldZ); car's world-space z is car.position.z (car itself never moves in z pre-boss)
      activeGates.forEach(g => {
        if (!g.resolved && (g.z + state.worldZ) > car.position.z - 0.3) {
          g.resolved = true;
          resolveGate(g);
        }
      });

      const pct = Math.min(100, (state.worldZ / Math.abs(state.bossZ)) * 100);
      document.getElementById('progressBarFill').style.width = pct + '%';

      wheels.forEach(w => w.rotation.x -= dt * 14);

      dustTimer += dt;
      if (dustTimer > 0.04) {
        dustTimer = 0;
        dustLife.push({ x: car.position.x + (Math.random() - 0.5) * 0.4, y: 0.1, z: car.position.z + 0.9, life: 1 });
      }
      dustLife.forEach(p => { p.z += dt * 2; p.y += dt * 0.3; p.life -= dt * 0.8; });
      while (dustLife.length > DUST_N) dustLife.shift();
      const posAttr = dust.geometry.attributes.position;
      for (let i = 0; i < DUST_N; i++) {
        const p = dustLife[i];
        if (p && p.life > 0) posAttr.setXYZ(i, p.x, p.y, p.z);
        else posAttr.setXYZ(i, 0, -5, 0);
      }
      posAttr.needsUpdate = true;

      // boss trigger: compare world-space Z of boss to world-space Z of car (bug fixed here)
      if ((state.bossZ + state.worldZ) > car.position.z - 0.5) {
        state.inBossFight = true;
      }
    } else {
      const playerPower = state.crowd, bossPower = state.bossCrowd;
      const total = playerPower + bossPower;
      const targetPos = (bossPower - playerPower) / total;
      state.pushPos += (targetPos - state.pushPos) * dt * 1.5;
      state.crowd -= dt * 2;
      state.bossCrowd -= dt * 2;
      document.getElementById('crowdCount').textContent = Math.floor(Math.max(0, state.crowd));

      if (bossGroup) bossGroup.position.z = state.bossZ + state.worldZ + state.pushPos * 2;
      car.position.z = -state.pushPos * 2;

      if (state.pushPos < -0.85) { state.ended = true; endLevel(true); }
      else if (state.pushPos > 0.85 || state.crowd <= 0) { state.ended = true; endLevel(false); }
    }
  }

  // ---------- render loop ----------
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    update(dt);

    const camZTarget = (state && state.inBossFight) ? car.position.z + 5 : 8;
    camera.position.z += (camZTarget - camera.position.z) * 0.08;
    camera.position.x += (car.position.x * 0.3 - camera.position.x) * 0.05;
    camera.lookAt(car.position.x * 0.5, 0.5, camera.position.z - 10);

    activeGates.forEach(g => {
      g.grp.children.forEach(c => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.rotation.z += dt * 1.5; });
    });

    renderer.render(scene, camera);
  }
  animate();

  // ---------- UI wiring ----------
  document.getElementById('playBtn').addEventListener('click', () => startLevel(progress.unlockedLevel || 1));
  document.getElementById('levelsBtn').addEventListener('click', () => { buildLevelGrid(); showScreen('levels'); });
  document.getElementById('backFromLevels').addEventListener('click', () => showScreen('menu'));
  document.getElementById('pauseBtn').addEventListener('click', () => { if (!state) return; state.paused = true; showScreen('pause'); });
  document.getElementById('resumeBtn').addEventListener('click', () => { state.paused = false; clock.getDelta(); showScreen(null); });
  document.getElementById('restartBtn').addEventListener('click', () => startLevel(state.def.levelNum));
  document.getElementById('menuFromPause').addEventListener('click', () => { state.running = false; showScreen('menu'); });
  document.getElementById('nextLevelBtn').addEventListener('click', () => startLevel(Math.min(TOTAL_LEVELS, state.def.levelNum + 1)));
  document.getElementById('menuFromWin').addEventListener('click', () => showScreen('menu'));
  document.getElementById('retryBtn').addEventListener('click', () => startLevel(state.def.levelNum));
  document.getElementById('menuFromLose').addEventListener('click', () => showScreen('menu'));

  showScreen('menu');
})();
