(function () {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('scoreVal');
  const speedEl = document.getElementById('speedVal');
  const comboEl = document.getElementById('comboVal');
  const nitroFill = document.getElementById('nitroFill');
  const bestEl = document.getElementById('bestVal');
  const finalScoreEl = document.getElementById('finalScore');
  const finalNearEl = document.getElementById('finalNear');

  const titleOverlay = document.getElementById('titleOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const muteBtn = document.getElementById('muteBtn');
  const pauseBtn = document.getElementById('pauseBtn');

  let bestScore = Number(localStorage.getItem('arcadedeck_best_apex-drift') || 0);
  bestEl.textContent = bestScore.toLocaleString();

  function syncMute() {
    muteBtn.textContent = window.ArcadeAudio.isMuted() ? 'Sound Off' : 'Sound On';
  }
  syncMute();

  let W = 800;
  let H = 500;
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(320, rect.width);
    H = Math.max(240, rect.height);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  let state = 'TITLE'; // TITLE | PLAYING | PAUSED | OVER
  let score = 0;
  let nearMisses = 0;
  let combo = 1;
  let comboTimer = 0;
  let nitro = 40;
  let speed = 340;
  let roadOffset = 0;
  let spawnTimer = 0;
  let shake = 0;
  let lastTime = 0;

  const keys = { left: false, right: false, boost: false };
  const player = { x: 0, y: 0, w: 38, h: 68, tilt: 0 };
  let traffic = [];
  let sparks = [];
  let floaters = [];

  function getRoadMetrics() {
    const roadW = Math.min(440, W * 0.72);
    const roadX = (W - roadW) / 2;
    const laneW = roadW / 4;
    return { roadX, roadW, laneW };
  }

  function resetGame() {
    const { roadX, roadW } = getRoadMetrics();
    player.x = roadX + roadW * 0.625;
    player.y = H - 104;
    player.tilt = 0;
    score = 0;
    nearMisses = 0;
    combo = 1;
    comboTimer = 0;
    nitro = 45;
    speed = 340;
    roadOffset = 0;
    spawnTimer = 0.6;
    shake = 0;
    traffic = [];
    sparks = [];
    floaters = [];
    state = 'PLAYING';
    titleOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    window.ArcadeAudio.click();
  }

  function spawnCar() {
    const { roadX, laneW } = getRoadMetrics();
    const lane = Math.floor(Math.random() * 4);
    const x = roadX + lane * laneW + laneW / 2;
    // Prevent impassable walls: ensure at least 1 lane clear near top
    const nearTop = traffic.filter((c) => c.y < 140);
    const occupied = new Set(nearTop.map((c) => c.lane));
    if (occupied.has(lane) || occupied.size >= 3) return;

    const palette = ['#475569', '#64748b', '#334155', '#d97706', '#0ea5e9'];
    const isTruck = Math.random() < 0.22;
    traffic.push({
      lane,
      x,
      y: -90,
      w: isTruck ? 42 : 36,
      h: isTruck ? 94 : 64,
      v: (isTruck ? 120 : 165) + Math.random() * 90,
      color: palette[Math.floor(Math.random() * palette.length)],
      passed: false,
      isTruck
    });
  }

  function emitSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color
      });
    }
  }

  function update(dt) {
    if (state !== 'PLAYING') return;
    const { roadX, roadW } = getRoadMetrics();
    player.y = H - 104;

    const boosting = keys.boost && nitro > 2;
    const targetSpeed = Math.min(760, 340 + score * 0.045) + (boosting ? 220 : 0);
    speed += (targetSpeed - speed) * Math.min(1, dt * 6);

    if (boosting) {
      nitro = Math.max(0, nitro - dt * 32);
    } else {
      nitro = Math.min(100, nitro + dt * 5.5);
    }

    const steerDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const steerSpeed = boosting ? 410 : 340;
    player.x += steerDir * steerSpeed * dt;
    const minX = roadX + player.w / 2 + 8;
    const maxX = roadX + roadW - player.w / 2 - 8;
    if (player.x < minX) player.x = minX;
    if (player.x > maxX) player.x = maxX;
    player.tilt += (steerDir * 0.17 - player.tilt) * Math.min(1, dt * 14);

    roadOffset = (roadOffset + speed * dt) % 64;
    score += (speed * dt * 0.14) * combo * (boosting ? 1.5 : 1);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCar();
      const difficulty = Math.min(0.55, score / 9000);
      spawnTimer = Math.max(0.28, 0.86 - difficulty) * (0.8 + Math.random() * 0.4);
    }

    for (let i = traffic.length - 1; i >= 0; i--) {
      const c = traffic[i];
      c.y += (speed - c.v) * dt;

      // Collision check (generous arcade hitbox)
      const dx = Math.abs(player.x - c.x);
      const dy = Math.abs(player.y - c.y);
      const hitX = (player.w + c.w) * 0.43;
      const hitY = (player.h + c.h) * 0.44;
      if (dx < hitX && dy < hitY) {
        shake = 14;
        emitSparks(player.x, player.y, '#ff4d2e', 28);
        endGame();
        return;
      }

      // Near miss detection
      if (!c.passed && c.y > player.y + 10) {
        c.passed = true;
        if (dx < (player.w + c.w) * 0.92 && Math.abs(c.y - player.y) < 110) {
          nearMisses++;
          combo = Math.min(8, combo + 1);
          comboTimer = 3.2;
          nitro = Math.min(100, nitro + 16);
          const bonus = 120 * combo;
          score += bonus;
          floaters.push({ x: player.x, y: player.y - 44, text: 'NEAR MISS +' + bonus, life: 0.9 });
          emitSparks(player.x, player.y, '#f59e0b', 8);
          window.ArcadeAudio.combo(combo);
        }
      }

      if (c.y > H + 120) {
        traffic.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.y -= 48 * dt;
      f.life -= dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }

    if (shake > 0) shake = Math.max(0, shake - dt * 36);

    scoreEl.textContent = Math.floor(score).toLocaleString();
    speedEl.textContent = Math.floor(speed * 0.45) + ' km/h';
    comboEl.textContent = combo + 'x';
    nitroFill.style.width = Math.round(nitro) + '%';
  }

  function endGame() {
    state = 'OVER';
    const finalVal = Math.floor(score);
    if (finalVal > bestScore) {
      bestScore = finalVal;
      localStorage.setItem('arcadedeck_best_apex-drift', String(bestScore));
      bestEl.textContent = bestScore.toLocaleString();
    }
    window.ArcadeAudio.reportScore('apex-drift', finalVal);
    window.ArcadeAudio.gameOver();
    finalScoreEl.textContent = finalVal.toLocaleString();
    finalNearEl.textContent = String(nearMisses);
    overOverlay.classList.remove('hidden');
  }

  function drawCar(x, y, w, h, color, isPlayer, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt || 0);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 4, -h / 2 + 6, w, h, 8);
    ctx.fill();

    // Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();

    // Cabin windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.24, w * 0.72, h * 0.44, 5);
    ctx.fill();

    // Headlights / Taillights
    if (isPlayer) {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-w * 0.38, -h / 2 + 2, 7, 4);
      ctx.fillRect(w * 0.38 - 7, -h / 2 + 2, 7, 4);

      ctx.fillStyle = '#ff4d2e';
      ctx.fillRect(-w * 0.4, h / 2 - 5, 9, 4);
      ctx.fillRect(w * 0.4 - 9, h / 2 - 5, 9, 4);
    } else {
      ctx.fillStyle = '#f87171';
      ctx.fillRect(-w * 0.36, h / 2 - 4, 8, 3);
      ctx.fillRect(w * 0.36 - 8, h / 2 - 4, 8, 3);
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Background urban shoulders
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, W, H);

    const { roadX, roadW, laneW } = getRoadMetrics();

    // Shoulder grid details
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let y = roadOffset - 64; y < H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(roadX, y);
      ctx.moveTo(roadX + roadW, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Asphalt
    ctx.fillStyle = '#151921';
    ctx.fillRect(roadX, 0, roadW, H);

    // Guardrail curbing
    ctx.fillStyle = '#ff4d2e';
    ctx.fillRect(roadX - 4, 0, 4, H);
    ctx.fillRect(roadX + roadW, 0, 4, H);

    // Lane dividers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([28, 36]);
    ctx.lineDashOffset = -roadOffset;
    for (let lane = 1; lane < 4; lane++) {
      const lx = roadX + lane * laneW;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Nitro trails behind player
    if (state === 'PLAYING' && keys.boost && nitro > 2) {
      const grad = ctx.createLinearGradient(player.x, player.y + 30, player.x, player.y + 110);
      grad.addColorStop(0, 'rgba(255, 77, 46, 0.85)');
      grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.4)');
      grad.addColorStop(1, 'rgba(255, 77, 46, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(player.x - 14, player.y + 30, 8, 76);
      ctx.fillRect(player.x + 6, player.y + 30, 8, 76);
    }

    // Traffic
    for (const c of traffic) {
      drawCar(c.x, c.y, c.w, c.h, c.color, false, 0);
    }

    // Player car
    if (state !== 'TITLE') {
      drawCar(player.x, player.y, player.w, player.h, '#e2e8f0', true, player.tilt);
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Floating callouts
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
    lastTime = ts;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function togglePause() {
    if (state === 'PLAYING') {
      state = 'PAUSED';
      pauseOverlay.classList.remove('hidden');
    } else if (state === 'PAUSED') {
      state = 'PLAYING';
      pauseOverlay.classList.add('hidden');
    }
  }

  window.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', ' '].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.boost = true;
    if (e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === 'Enter' && (state === 'TITLE' || state === 'OVER')) resetGame();
  });

  window.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.boost = false;
  });

  function bindHold(id, prop) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', () => { keys[prop] = true; });
    el.addEventListener('pointerup', () => { keys[prop] = false; });
    el.addEventListener('pointerleave', () => { keys[prop] = false; });
  }
  bindHold('touchLeft', 'left');
  bindHold('touchRight', 'right');
  bindHold('touchNitro', 'boost');

  document.getElementById('startBtn').addEventListener('click', resetGame);
  document.getElementById('restartBtn').addEventListener('click', resetGame);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  pauseBtn.addEventListener('click', togglePause);
  muteBtn.addEventListener('click', function () {
    window.ArcadeAudio.toggleMute();
    syncMute();
  });
})();
