(function () {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const waveEl = document.getElementById('waveVal');
  const hullEl = document.getElementById('hullVal');
  const scrapEl = document.getElementById('scrapVal');
  const scoreEl = document.getElementById('scoreVal');
  const autoBtn = document.getElementById('autoBtn');
  const muteBtn = document.getElementById('muteBtn');

  const upgRate = document.getElementById('upgRate');
  const upgPower = document.getElementById('upgPower');
  const upgMulti = document.getElementById('upgMulti');
  const upgRepair = document.getElementById('upgRepair');
  const costRateEl = document.getElementById('costRate');
  const costPowerEl = document.getElementById('costPower');
  const costMultiEl = document.getElementById('costMulti');
  const costRepairEl = document.getElementById('costRepair');

  const titleOverlay = document.getElementById('titleOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const finalScoreEl = document.getElementById('finalScore');
  const finalWaveEl = document.getElementById('finalWave');

  function syncMute() { muteBtn.textContent = window.ArcadeAudio.isMuted() ? 'Sound Off' : 'Sound On'; }
  syncMute();

  let W = 800, H = 500;
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(320, r.width);
    H = Math.max(240, r.height);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  let state = 'TITLE';
  let autoFire = true;
  let firing = false;
  let aimX = 500, aimY = 250;
  let turretAngle = 0;

  let hull = 100, maxHull = 100, scrap = 0, score = 0, wave = 1;
  let waveRemaining = 10, spawnCooldown = 0, fireCooldown = 0;
  let rateLvl = 1, powerLvl = 1, multiLvl = 1;

  let bullets = [];
  let enemies = [];
  let particles = [];

  function costs() {
    return {
      rate: 25 + rateLvl * 15,
      power: 30 + powerLvl * 20,
      multi: multiLvl >= 3 ? 0 : 75 * multiLvl,
      repair: 40
    };
  }

  function syncHud() {
    const c = costs();
    waveEl.textContent = String(wave);
    hullEl.textContent = Math.max(0, Math.round(hull)) + ' / ' + maxHull;
    scrapEl.textContent = String(scrap);
    scoreEl.textContent = score.toLocaleString();

    costRateEl.textContent = rateLvl >= 6 ? 'MAX' : String(c.rate);
    costPowerEl.textContent = powerLvl >= 6 ? 'MAX' : String(c.power);
    costMultiEl.textContent = multiLvl >= 3 ? 'MAX' : String(c.multi);
    costRepairEl.textContent = String(c.repair);

    upgRate.disabled = rateLvl >= 6 || scrap < c.rate;
    upgPower.disabled = powerLvl >= 6 || scrap < c.power;
    upgMulti.disabled = multiLvl >= 3 || scrap < c.multi;
    upgRepair.disabled = hull >= maxHull || scrap < c.repair;
  }

  function startGame() {
    hull = 100;
    scrap = 20;
    score = 0;
    wave = 1;
    waveRemaining = 10;
    spawnCooldown = 0.5;
    fireCooldown = 0;
    rateLvl = 1;
    powerLvl = 1;
    multiLvl = 1;
    bullets = [];
    enemies = [];
    particles = [];
    state = 'PLAYING';
    titleOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    syncHud();
    window.ArcadeAudio.click();
  }

  function spawnEnemy() {
    const cx = W / 2, cy = H / 2;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.hypot(W, H) * 0.54;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;

    const roll = Math.random();
    let kind = 'scout';
    if (wave >= 2 && roll > 0.72) kind = 'dasher';
    if (wave >= 3 && roll > 0.87) kind = 'heavy';

    const hp = kind === 'heavy' ? 6 + wave * 2 : kind === 'dasher' ? 2 + Math.floor(wave * 0.6) : 3 + Math.floor(wave * 0.8);
    const spd = kind === 'dasher' ? 92 + wave * 5 : kind === 'heavy' ? 42 + wave * 2 : 62 + wave * 3.5;
    const r = kind === 'heavy' ? 18 : kind === 'dasher' ? 11 : 13;
    const reward = kind === 'heavy' ? 22 : kind === 'dasher' ? 12 : 10;

    enemies.push({ x, y, hp, maxHp: hp, spd, r, kind, reward, dmg: kind === 'heavy' ? 22 : 12 });
  }

  function shoot() {
    const cx = W / 2, cy = H / 2;
    const spread = multiLvl === 1 ? [0] : multiLvl === 2 ? [-0.11, 0.11] : [-0.18, 0, 0.18];
    const dmg = 1.4 + (powerLvl - 1) * 0.85;
    for (const offset of spread) {
      const a = turretAngle + offset;
      bullets.push({
        x: cx + Math.cos(a) * 28,
        y: cy + Math.sin(a) * 28,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        dmg
      });
    }
    window.ArcadeAudio.shoot();
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.35, color });
    }
  }

  function buyUpgrade(type) {
    if (state !== 'PLAYING') return;
    const c = costs();
    if (type === 'rate' && rateLvl < 6 && scrap >= c.rate) { scrap -= c.rate; rateLvl++; window.ArcadeAudio.win(); }
    else if (type === 'power' && powerLvl < 6 && scrap >= c.power) { scrap -= c.power; powerLvl++; window.ArcadeAudio.win(); }
    else if (type === 'multi' && multiLvl < 3 && scrap >= c.multi) { scrap -= c.multi; multiLvl++; window.ArcadeAudio.win(); }
    else if (type === 'repair' && hull < maxHull && scrap >= c.repair) { scrap -= c.repair; hull = Math.min(maxHull, hull + 30); window.ArcadeAudio.score(); }
    syncHud();
  }

  function update(dt) {
    if (state !== 'PLAYING') return;
    const cx = W / 2, cy = H / 2;
    turretAngle = Math.atan2(aimY - cy, aimX - cx);

    fireCooldown -= dt;
    const interval = Math.max(0.095, 0.32 - (rateLvl - 1) * 0.042);
    if ((autoFire || firing) && fireCooldown <= 0) {
      shoot();
      fireCooldown = interval;
    }

    if (waveRemaining > 0) {
      spawnCooldown -= dt;
      if (spawnCooldown <= 0) {
        spawnEnemy();
        waveRemaining--;
        spawnCooldown = Math.max(0.28, 1.12 - wave * 0.075);
      }
    } else if (enemies.length === 0) {
      wave++;
      waveRemaining = 9 + wave * 3;
      scrap += 15;
      score += wave * 100;
      window.ArcadeAudio.win();
      syncHud();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
        bullets.splice(i, 1);
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = cx - e.x, dy = cy - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.x += (dx / dist) * e.spd * dt;
      e.y += (dy / dist) * e.spd * dt;

      if (dist < 34 + e.r) {
        hull -= e.dmg;
        burst(e.x, e.y, '#ff4d2e', 14);
        enemies.splice(i, 1);
        window.ArcadeAudio.hit();
        syncHud();
        if (hull <= 0) {
          state = 'OVER';
          const prev = Number(localStorage.getItem('arcadedeck_best_bastion-defense') || 0);
          if (score > prev) localStorage.setItem('arcadedeck_best_bastion-defense', String(score));
          window.ArcadeAudio.reportScore('bastion-defense', score);
          window.ArcadeAudio.gameOver();
          finalScoreEl.textContent = score.toLocaleString();
          finalWaveEl.textContent = String(wave);
          overOverlay.classList.remove('hidden');
          return;
        }
        continue;
      }

      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 5) {
          e.hp -= b.dmg;
          bullets.splice(bi, 1);
          burst(b.x, b.y, '#f59e0b', 4);
          if (e.hp <= 0) {
            scrap += e.reward;
            score += e.reward * 5;
            burst(e.x, e.y, '#ff4d2e', 10);
            enemies.splice(i, 1);
            window.ArcadeAudio.score();
            syncHud();
          }
          break;
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function draw() {
    const cx = W / 2, cy = H / 2;
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, W, H);

    // Tactical range rings
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    [90, 175, 260].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Aim reticle line
    if (state === 'PLAYING') {
      ctx.strokeStyle = 'rgba(255, 77, 46, 0.22)';
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(aimX, aimY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Bullets
    for (const b of bullets) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(Math.atan2(cy - e.y, cx - e.x));
      ctx.fillStyle = e.kind === 'heavy' ? '#94a3b8' : e.kind === 'dasher' ? '#f59e0b' : '#38bdf8';
      ctx.beginPath();
      if (e.kind === 'dasher') {
        ctx.moveTo(e.r, 0);
        ctx.lineTo(-e.r, -e.r * 0.75);
        ctx.lineTo(-e.r * 0.4, 0);
        ctx.lineTo(-e.r, e.r * 0.75);
      } else if (e.kind === 'heavy') {
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3;
          const px = Math.cos(a) * e.r, py = Math.sin(a) * e.r;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      } else {
        ctx.rect(-e.r * 0.85, -e.r * 0.85, e.r * 1.7, e.r * 1.7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (e.hp < e.maxHp) {
        const bw = e.r * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 9, bw, 4);
        ctx.fillStyle = '#ff4d2e';
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 9, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // Central Bastion Turret
    ctx.save();
    ctx.translate(cx, cy);
    // Hull ring
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hull > 35 ? '#10b981' : '#ff4d2e';
    ctx.beginPath();
    ctx.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, hull / maxHull));
    ctx.stroke();

    // Base & Barrel
    ctx.fillStyle = '#1e2430';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(turretAngle);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(4, -5, 26, 10);
    ctx.fillStyle = '#ff4d2e';
    ctx.fillRect(22, -3, 8, 6);
    ctx.restore();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2.8);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  let last = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    aimX = e.clientX - r.left;
    aimY = e.clientY - r.top;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    aimX = e.clientX - r.left;
    aimY = e.clientY - r.top;
    firing = true;
  });
  window.addEventListener('pointerup', () => { firing = false; });

  function togglePause() {
    if (state === 'PLAYING') { state = 'PAUSED'; pauseOverlay.classList.remove('hidden'); }
    else if (state === 'PAUSED') { state = 'PLAYING'; pauseOverlay.classList.add('hidden'); }
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === '1') buyUpgrade('rate');
    if (e.key === '2') buyUpgrade('power');
    if (e.key === '3') buyUpgrade('multi');
    if (e.key === '4') buyUpgrade('repair');
    if (e.key === 'p' || e.key === 'P') togglePause();
  });

  upgRate.addEventListener('click', () => buyUpgrade('rate'));
  upgPower.addEventListener('click', () => buyUpgrade('power'));
  upgMulti.addEventListener('click', () => buyUpgrade('multi'));
  upgRepair.addEventListener('click', () => buyUpgrade('repair'));
  autoBtn.addEventListener('click', () => {
    autoFire = !autoFire;
    autoBtn.textContent = autoFire ? 'Auto-Fire On' : 'Auto-Fire Off';
    autoBtn.classList.toggle('active', autoFire);
  });
  document.getElementById('startBtn').addEventListener('click', startGame);
  document.getElementById('restartBtn').addEventListener('click', startGame);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('pauseBtn').addEventListener('click', togglePause);
  muteBtn.addEventListener('click', () => { window.ArcadeAudio.toggleMute(); syncMute(); });
})();
