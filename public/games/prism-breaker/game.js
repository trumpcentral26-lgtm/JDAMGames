(function () {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('scoreVal');
  const stageEl = document.getElementById('stageVal');
  const livesEl = document.getElementById('livesVal');
  const bestEl = document.getElementById('bestVal');
  const titleOverlay = document.getElementById('titleOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const overOverlay = document.getElementById('overOverlay');
  const overKicker = document.getElementById('overKicker');
  const overTitle = document.getElementById('overTitle');
  const finalScoreEl = document.getElementById('finalScore');
  const finalStageEl = document.getElementById('finalStage');
  const muteBtn = document.getElementById('muteBtn');

  let bestScore = Number(localStorage.getItem('arcadedeck_best_prism-breaker') || 0);
  bestEl.textContent = bestScore.toLocaleString();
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
    if (paddle) paddle.y = H - 36;
  }

  let state = 'TITLE';
  let score = 0;
  let stage = 1;
  let lives = 3;
  let wideTimer = 0;
  let slowTimer = 0;
  let bricks = [];
  let balls = [];
  let powerups = [];
  let particles = [];
  const keys = { left: false, right: false };
  const paddle = { x: 400, y: 460, baseW: 112, w: 112, h: 13 };

  window.addEventListener('resize', resize);
  resize();

  const ROW_COLORS = ['#ff4d2e', '#f59e0b', '#e2e8f0', '#64748b', '#475569'];

  function buildStage(num) {
    bricks = [];
    const cols = 10;
    const rows = 5 + Math.min(2, num - 1);
    const padX = Math.max(24, W * 0.08);
    const gap = 6;
    const bw = (W - padX * 2 - gap * (cols - 1)) / cols;
    const bh = 22;
    const topOffset = 46;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Stage patterns
        if (num === 2 && (c + r) % 2 === 1 && r > 0 && r < rows - 1) continue;
        if (num === 3 && Math.abs(c - 4.5) > r + 1.5) continue;
        if (num === 4 && (c === 2 || c === 7) && r % 2 === 0) continue;
        const hp = r === 0 ? 2 : (num >= 3 && r === 1 ? 2 : 1);
        bricks.push({
          x: padX + c * (bw + gap),
          y: topOffset + r * (bh + gap),
          w: bw,
          h: bh,
          hp,
          maxHp: hp,
          color: ROW_COLORS[r % ROW_COLORS.length]
        });
      }
    }
  }

  function spawnBall(stuck) {
    const speed = 380 + stage * 28;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    balls.push({
      x: paddle.x,
      y: paddle.y - 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 7,
      stuck: !!stuck
    });
  }

  function startGame() {
    score = 0;
    stage = 1;
    lives = 3;
    wideTimer = 0;
    slowTimer = 0;
    powerups = [];
    particles = [];
    paddle.x = W / 2;
    paddle.y = H - 36;
    paddle.w = paddle.baseW;
    buildStage(stage);
    balls = [];
    spawnBall(true);
    state = 'PLAYING';
    titleOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    updateHud();
    window.ArcadeAudio.click();
  }

  function updateHud() {
    scoreEl.textContent = score.toLocaleString();
    stageEl.textContent = stage + ' / 4';
    livesEl.textContent = String(lives);
  }

  function emitParticles(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 170;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.4, color });
    }
  }

  function finish(won) {
    state = 'OVER';
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem('arcadedeck_best_prism-breaker', String(bestScore));
      bestEl.textContent = bestScore.toLocaleString();
    }
    window.ArcadeAudio.reportScore('prism-breaker', score);
    if (won) window.ArcadeAudio.win(); else window.ArcadeAudio.gameOver();
    overKicker.textContent = won ? 'All Stages Cleared' : 'Game Over';
    overTitle.textContent = won ? 'Victory' : 'Out of Orbs';
    finalScoreEl.textContent = score.toLocaleString();
    finalStageEl.textContent = stage + ' / 4';
    overOverlay.classList.remove('hidden');
  }

  function update(dt) {
    if (state !== 'PLAYING') return;
    if (wideTimer > 0) {
      wideTimer -= dt;
      paddle.w = paddle.baseW * 1.48;
    } else {
      paddle.w = paddle.baseW;
    }
    if (slowTimer > 0) slowTimer -= dt;

    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    paddle.x += move * 560 * dt;
    paddle.x = Math.max(paddle.w / 2 + 8, Math.min(W - paddle.w / 2 - 8, paddle.x));

    const speedMul = slowTimer > 0 ? 0.72 : 1;

    for (let bi = balls.length - 1; bi >= 0; bi--) {
      const b = balls[bi];
      if (b.stuck) {
        b.x = paddle.x;
        b.y = paddle.y - paddle.h / 2 - b.r - 1;
        continue;
      }

      b.x += b.vx * speedMul * dt;
      b.y += b.vy * speedMul * dt;

      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); window.ArcadeAudio.click(); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); window.ArcadeAudio.click(); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); window.ArcadeAudio.click(); }

      // Paddle bounce
      if (
        b.vy > 0 &&
        b.y + b.r >= paddle.y - paddle.h / 2 &&
        b.y - b.r <= paddle.y + paddle.h / 2 &&
        b.x >= paddle.x - paddle.w / 2 - 4 &&
        b.x <= paddle.x + paddle.w / 2 + 4
      ) {
        const hitPos = (b.x - paddle.x) / (paddle.w / 2);
        const speed = Math.hypot(b.vx, b.vy);
        const angle = hitPos * 1.15 - Math.PI / 2;
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.y = paddle.y - paddle.h / 2 - b.r - 1;
        window.ArcadeAudio.click();
      }

      // Brick collision
      for (let i = bricks.length - 1; i >= 0; i--) {
        const br = bricks[i];
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          const overlapLeft = (b.x + b.r) - br.x;
          const overlapRight = (br.x + br.w) - (b.x - b.r);
          const overlapTop = (b.y + b.r) - br.y;
          const overlapBottom = (br.y + br.h) - (b.y - b.r);
          const minX = Math.min(overlapLeft, overlapRight);
          const minY = Math.min(overlapTop, overlapBottom);
          if (minX < minY) b.vx = -b.vx; else b.vy = -b.vy;

          br.hp--;
          score += br.hp <= 0 ? 50 : 20;
          emitParticles(br.x + br.w / 2, br.y + br.h / 2, br.color);
          if (br.hp <= 0) {
            if (Math.random() < 0.19) {
              const kinds = ['MULTI', 'WIDE', 'SLOW'];
              powerups.push({
                x: br.x + br.w / 2,
                y: br.y + br.h / 2,
                kind: kinds[Math.floor(Math.random() * kinds.length)],
                vy: 155
              });
            }
            bricks.splice(i, 1);
            window.ArcadeAudio.score();
          } else {
            window.ArcadeAudio.click();
          }
          updateHud();
          break;
        }
      }

      if (b.y - b.r > H) {
        balls.splice(bi, 1);
      }
    }

    if (balls.length === 0) {
      lives--;
      updateHud();
      if (lives <= 0) {
        finish(false);
        return;
      }
      window.ArcadeAudio.hit();
      spawnBall(true);
    }

    // Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += p.vy * dt;
      if (Math.abs(p.y - paddle.y) < 18 && Math.abs(p.x - paddle.x) < paddle.w / 2 + 16) {
        if (p.kind === 'WIDE') wideTimer = 11;
        if (p.kind === 'SLOW') slowTimer = 8;
        if (p.kind === 'MULTI' && balls.length < 6) {
          const ref = balls[0];
          if (ref) {
            ref.stuck = false;
            balls.push({ x: ref.x, y: ref.y, vx: -ref.vx, vy: ref.vy, r: 7, stuck: false });
            balls.push({ x: ref.x, y: ref.y, vx: ref.vx * 0.7, vy: -Math.abs(ref.vy), r: 7, stuck: false });
          }
        }
        score += 100;
        window.ArcadeAudio.win();
        updateHud();
        powerups.splice(i, 1);
      } else if (p.y > H + 20) {
        powerups.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    if (bricks.length === 0) {
      if (stage >= 4) {
        score += lives * 300;
        updateHud();
        finish(true);
      } else {
        stage++;
        powerups = [];
        balls = [];
        buildStage(stage);
        spawnBall(true);
        updateHud();
        window.ArcadeAudio.win();
      }
    }
  }

  function draw() {
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid backdrop
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Bricks
    for (const br of bricks) {
      ctx.fillStyle = br.color;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 4);
      ctx.fill();
      if (br.hp > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Powerups
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of powerups) {
      ctx.fillStyle = p.kind === 'MULTI' ? '#ff4d2e' : p.kind === 'WIDE' ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(p.x - 24, p.y - 10, 48, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#0b0d10';
      ctx.fillText(p.kind, p.x, p.y + 0.5);
    }

    // Paddle
    ctx.fillStyle = wideTimer > 0 ? '#10b981' : '#f4f5f7';
    ctx.beginPath();
    ctx.roundRect(paddle.x - paddle.w / 2, paddle.y - paddle.h / 2, paddle.w, paddle.h, 6);
    ctx.fill();

    // Balls
    for (const b of balls) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff4d2e';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 2.5);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
    }
    ctx.globalAlpha = 1;

    if (state === 'PLAYING' && balls.some((b) => b.stuck)) {
      ctx.fillStyle = 'rgba(244,245,247,0.75)';
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Click or press Space to launch orb', W / 2, H - 70);
    }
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

  function launchStuck() {
    if (state !== 'PLAYING') return;
    let launched = false;
    balls.forEach((b) => { if (b.stuck) { b.stuck = false; launched = true; } });
    if (launched) window.ArcadeAudio.jump();
  }

  canvas.addEventListener('pointermove', function (e) {
    if (state !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    paddle.x = Math.max(paddle.w / 2 + 8, Math.min(W - paddle.w / 2 - 8, e.clientX - rect.left));
  });
  canvas.addEventListener('pointerdown', launchStuck);

  function togglePause() {
    if (state === 'PLAYING') { state = 'PAUSED'; pauseOverlay.classList.remove('hidden'); }
    else if (state === 'PAUSED') { state = 'PLAYING'; pauseOverlay.classList.add('hidden'); }
  }

  window.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === ' ') launchStuck();
    if (e.key === 'p' || e.key === 'P') togglePause();
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  document.getElementById('startBtn').addEventListener('click', startGame);
  document.getElementById('restartBtn').addEventListener('click', startGame);
  document.getElementById('resumeBtn').addEventListener('click', togglePause);
  document.getElementById('pauseBtn').addEventListener('click', togglePause);
  muteBtn.addEventListener('click', function () { window.ArcadeAudio.toggleMute(); syncMute(); });
})();
