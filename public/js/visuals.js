/**
 * public/js/visuals.js
 * --------------------
 * Procedural Canvas bursts (Mystery Box shatter sparks, podium confetti) and
 * procedural Ink Blooper SVG windshield splats (zero static image files).
 */

(function () {
  const canvas = document.getElementById("fxCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const particles = [];
  let animating = false;

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  if (canvas) {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
  }

  function runLoop() {
    if (!ctx || particles.length === 0) {
      animating = false;
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    animating = true;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= p.decay;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#17161B";
      ctx.lineWidth = 1.5;
      ctx.fillRect(p.x, p.y, p.size, p.size * 0.72);
      ctx.strokeRect(p.x, p.y, p.size, p.size * 0.72);
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(runLoop);
  }

  function spawnBurst(count = 24, colors = ["#F2B705", "#DF3B2E", "#1E5DD8"]) {
    if (!canvas) return;
    const originX = canvas.width * 0.5;
    const originY = Math.min(canvas.height * 0.32, 220);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6;
      particles.push({
        x: originX + (Math.random() - 0.5) * 90,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.4,
        gravity: 0.18,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1,
        decay: 0.02 + Math.random() * 0.015
      });
    }

    if (!animating) requestAnimationFrame(runLoop);
  }

  function spawnConfetti() {
    if (!canvas) return;
    const palette = ["#DF3B2E", "#1E5DD8", "#F2B705", "#1B9A67", "#E96820"];
    for (let i = 0; i < 70; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -12 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 2.2 + Math.random() * 4,
        gravity: 0.06,
        size: 7 + Math.random() * 4,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.008 + Math.random() * 0.006
      });
    }
    if (!animating) requestAnimationFrame(runLoop);
  }

  /**
   * Generates glossy comic Ink Blooper splat SVG for the windshield overlay.
   */
  function getInkSplatSvg() {
    return `
      <svg width="100%" height="100%" viewBox="0 0 900 400" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <g fill="#17161B" opacity="0.88">
          <path d="M180 110 C220 75, 290 95, 295 145 C300 190, 250 225, 200 210 C150 195, 145 140, 180 110 Z"/>
          <circle cx="145" cy="175" r="24"/>
          <circle cx="325" cy="120" r="18"/>
          <path d="M560 155 C610 115, 700 135, 710 195 C720 250, 650 295, 595 275 C530 255, 520 190, 560 155 Z"/>
          <circle cx="745" cy="170" r="22"/>
          <circle cx="520" cy="240" r="16"/>
          <path d="M370 65 C410 40, 465 55, 470 95 C475 130, 435 155, 395 145 C355 135, 345 90, 370 65 Z"/>
        </g>
        <g fill="#44414D" opacity="0.55">
          <ellipse cx="210" cy="125" rx="22" ry="10" transform="rotate(-18 210 125)"/>
          <ellipse cx="605" cy="178" rx="28" ry="12" transform="rotate(-14 605 178)"/>
        </g>
      </svg>
    `;
  }

  window.Visuals = {
    spawnBurst,
    spawnConfetti,
    getInkSplatSvg
  };
})();
