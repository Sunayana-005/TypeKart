/**
 * public/js/assets/kartRenderer.js
 * --------------------------------
 * 100% real-time procedural HTML5 Canvas kart & driver renderer for TYPEKART.
 * Draws 5 chassis x 6 comic paint finishes x 6 driver hats x 8 live status effects
 * with crisp #17161B ink outlines and cel-shaded highlights (zero stored sprite files).
 */

(function () {
  const INK = "#17161B";

  const CHASSIS_LIST = [
    { id: "street", name: "Oobi Kart" },
    { id: "wedge", name: "Scuderia F1" },
    { id: "buggy", name: "Ooli Kart" },
    { id: "hover", name: "Cyber Formula" },
    { id: "cart", name: "Oodi Kart" },
    { id: "oopi", name: "Oopi Kart" },
    { id: "oozi", name: "Oozi Kart" }
  ];

  const HAT_LIST = [
    { id: "visor", name: "GP Visor" },
    { id: "crown", name: "King Crown" },
    { id: "cone", name: "Traffic Cone" },
    { id: "propeller", name: "Propeller Cap" },
    { id: "cat", name: "Cat Helmet" },
    { id: "mohawk", name: "Flame Crest" }
  ];

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /**
   * Draws a single rear tire with animated tread lines (or squished flat tire).
   */
  function drawTire(ctx, x, y, w, h, phase, isFlat) {
    ctx.save();
    ctx.translate(x, y);
    if (isFlat) {
      ctx.rotate(0.22);
      ctx.scale(1.18, 0.72);
    }

    roundRectPath(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fillStyle = "#262530";
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Rolling comic tread bars
    ctx.strokeStyle = "#484759";
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const ty = ((i * 8 + phase * 14) % (h - 6)) - (h - 6) / 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, ty);
      ctx.lineTo(w / 2 - 3, ty);
      ctx.stroke();
    }

    // Rim highlight dot
    ctx.fillStyle = "#EAE2CF";
    ctx.fillRect(-w / 2 + 2.5, -h / 2 + 3, 2.5, h - 6);
    ctx.restore();
  }

  /**
   * Draws twin exhaust pipes & dynamic layered flames proportional to speedRatio.
   */
  function drawExhaust(ctx, speedRatio, status, timeSec) {
    const isBoost = status === "boost" || speedRatio > 0.85;
    const pipes = [-17, 17];

    pipes.forEach((px) => {
      // Exhaust pipe barrel
      roundRectPath(ctx, px - 5, 10, 10, 11, 3);
      ctx.fillStyle = "#5A5D6E";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(px, 19, 3.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Layered comic exhaust flames when moving fast or boosting
      if (speedRatio > 0.35 || isBoost) {
        const flicker = Math.sin(timeSec * 34 + px) * 3;
        const flameLen = (isBoost ? 24 : 11) * Math.max(0.5, speedRatio) + flicker;
        const flameW = isBoost ? 7.5 : 4.5;

        // Outer vermilion flame
        ctx.beginPath();
        ctx.moveTo(px - flameW, 20);
        ctx.quadraticCurveTo(px, 20 + flameLen + 6, px + flameW, 20);
        ctx.closePath();
        ctx.fillStyle = "#DF3B2E";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();

        // Inner marigold flame core
        ctx.beginPath();
        ctx.moveTo(px - flameW * 0.55, 20);
        ctx.quadraticCurveTo(px, 20 + flameLen * 0.7, px + flameW * 0.55, 20);
        ctx.closePath();
        ctx.fillStyle = "#F2B705";
        ctx.fill();
      }
    });
  }

  /**
   * Draws the selected kart chassis in cel-shaded third-person view.
   */
  function drawChassis(ctx, chassisId, paint, timeSec) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (chassisId === "wedge") {
      // APEX WEDGE — Sharp aerodynamic sports wedge + tall wing
      ctx.beginPath();
      ctx.moveTo(-36, 12);
      ctx.lineTo(-27, -15);
      ctx.lineTo(27, -15);
      ctx.lineTo(36, 12);
      ctx.closePath();
      ctx.fillStyle = paint.primary;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Lower shade band
      ctx.fillStyle = paint.shade;
      ctx.fillRect(-33, 4, 66, 8);
      ctx.strokeRect(-33, 4, 66, 8);

      // Center racing stripe
      ctx.fillStyle = paint.stripe;
      ctx.beginPath();
      ctx.moveTo(-7, -14);
      ctx.lineTo(7, -14);
      ctx.lineTo(10, 12);
      ctx.lineTo(-10, 12);
      ctx.closePath();
      ctx.fill();

      // Wide carbon-ink spoiler wing
      roundRectPath(ctx, -38, -22, 76, 8, 3);
      ctx.fillStyle = paint.accent;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      return;
    }

    if (chassisId === "buggy") {
      // BANANA BUGGY — Curved dune tub + exposed chrome roll-cage
      ctx.beginPath();
      ctx.moveTo(-32, 12);
      ctx.quadraticCurveTo(-36, -12, -18, -16);
      ctx.lineTo(18, -16);
      ctx.quadraticCurveTo(36, -12, 32, 12);
      ctx.closePath();
      ctx.fillStyle = paint.primary;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Cel highlight curve
      ctx.strokeStyle = paint.highlight;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-24, -8);
      ctx.quadraticCurveTo(0, -14, 24, -8);
      ctx.stroke();

      // Chunky rear roll-bar arch
      ctx.strokeStyle = "#EAE2CF";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -10, 23, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -10, 25.5, Math.PI, 0);
      ctx.stroke();

      // Rear bumper bar
      roundRectPath(ctx, -28, 7, 56, 8, 4);
      ctx.fillStyle = paint.accent;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      return;
    }

    if (chassisId === "hover") {
      // SAUCER POD — Retro comic saucer rim + anti-grav hover rings
      const pulse = Math.sin(timeSec * 10) * 2;
      ctx.fillStyle = "#F2B705";
      ctx.beginPath();
      ctx.ellipse(0, 14 + pulse * 0.3, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Main saucer deck
      ctx.beginPath();
      ctx.ellipse(0, 2, 42, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = paint.primary;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Glossy rim stripe
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = paint.highlight;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Three comic porthole rivets
      [-22, 0, 22].forEach((rx) => {
        ctx.beginPath();
        ctx.arc(rx, 9, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = paint.stripe;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });
      return;
    }

    if (chassisId === "cart") {
      // SUPERMARKET CART — Wire-mesh basket + red handlebar!
      // Lower steel frame
      roundRectPath(ctx, -31, 6, 62, 9, 4);
      ctx.fillStyle = paint.primary;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Basket outline
      ctx.beginPath();
      ctx.moveTo(-28, 7);
      ctx.lineTo(-33, -18);
      ctx.lineTo(33, -18);
      ctx.lineTo(28, 7);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 253, 247, 0.78)";
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Wire mesh grid lines
      ctx.strokeStyle = "#5A5D6E";
      ctx.lineWidth = 1.8;
      for (let gx = -20; gx <= 20; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, -17);
        ctx.lineTo(gx * 0.88, 6);
        ctx.stroke();
      }
      for (let gy = -11; gy <= 0; gy += 6) {
        ctx.beginPath();
        ctx.moveTo(-30, gy);
        ctx.lineTo(30, gy);
        ctx.stroke();
      }

      // Iconic colored supermarket push handlebar
      roundRectPath(ctx, -34, -24, 68, 7, 3.5);
      ctx.fillStyle = paint.primary;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      return;
    }

    // DEFAULT: "street" — GRAND PRIX GT (Rounded Italian racer + number badge + rear wing)
    roundRectPath(ctx, -34, -14, 68, 28, 12);
    ctx.fillStyle = paint.primary;
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Bottom shadow strip
    roundRectPath(ctx, -32, 4, 64, 10, 5);
    ctx.fillStyle = paint.shade;
    ctx.fill();

    // Cel highlight along top shoulder
    ctx.strokeStyle = paint.highlight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(24, -10);
    ctx.stroke();

    // Center racing stripe & classic ivory race roundel
    ctx.fillStyle = paint.stripe;
    ctx.fillRect(-6, -13, 12, 26);

    ctx.beginPath();
    ctx.arc(0, 1, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFDF7";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Tiny checkered center mark inside roundel
    ctx.fillStyle = INK;
    ctx.fillRect(-3.5, -2.5, 3.5, 3.5);
    ctx.fillRect(0, 1, 3.5, 3.5);

    // Compact rear spoiler bar
    roundRectPath(ctx, -28, -20, 56, 7, 3);
    ctx.fillStyle = paint.accent;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  /**
   * Draws the driver torso, helmet head, and chosen hat/accessory.
   */
  function drawDriver(ctx, hatId, paint, steer, timeSec, speedRatio, isReverse) {
    ctx.save();
    ctx.translate(steer * 4, -18);
    ctx.rotate(steer * 0.14);

    // Racing suit shoulders
    roundRectPath(ctx, -15, -4, 30, 14, 7);
    ctx.fillStyle = "#FFFDF7";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Colored scarf / collar stripe
    ctx.fillStyle = paint.accent;
    ctx.fillRect(-10, -4, 20, 5);

    // Helmet head sphere
    ctx.beginPath();
    ctx.arc(0, -14, 13.5, 0, Math.PI * 2);
    ctx.fillStyle = paint.primary;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Helmet cel-highlight
    ctx.beginPath();
    ctx.arc(-4.5, -18.5, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = paint.highlight;
    ctx.fill();

    // If Reverse Curse is active, driver faces BACKWARD looking shocked at the camera!
    if (isReverse) {
      roundRectPath(ctx, -9, -18, 18, 8, 4);
      ctx.fillStyle = "#FFFDF7";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-4, -14, 2, 0, Math.PI * 2);
      ctx.arc(4, -14, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Rear helmet racing stripe & goggle strap
      ctx.fillStyle = paint.stripe;
      ctx.fillRect(-2.5, -27, 5, 25);
      ctx.fillStyle = "#262530";
      ctx.fillRect(-13, -15, 26, 4);
    }

    // Hat accessories on top of helmet
    if (hatId === "crown") {
      ctx.beginPath();
      ctx.moveTo(-11, -24);
      ctx.lineTo(-13, -36);
      ctx.lineTo(-5, -30);
      ctx.lineTo(0, -39);
      ctx.lineTo(5, -30);
      ctx.lineTo(13, -36);
      ctx.lineTo(11, -24);
      ctx.closePath();
      ctx.fillStyle = "#F2B705";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = "#DF3B2E";
      ctx.beginPath();
      ctx.arc(0, -29, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (hatId === "cone") {
      // Striped Traffic Cone
      ctx.beginPath();
      ctx.moveTo(-12, -24);
      ctx.lineTo(-3, -44);
      ctx.lineTo(3, -44);
      ctx.lineTo(12, -24);
      ctx.closePath();
      ctx.fillStyle = "#E96820";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // White reflective stripes
      ctx.fillStyle = "#FFFDF7";
      ctx.fillRect(-7, -33, 14, 4);
      roundRectPath(ctx, -14, -26, 28, 4.5, 2);
      ctx.fillStyle = "#E96820";
      ctx.fill();
      ctx.stroke();
    } else if (hatId === "propeller") {
      // Colorful Comic Propeller Cap with actively spinning blade!
      ctx.beginPath();
      ctx.arc(0, -24, 11, Math.PI, 0);
      ctx.fillStyle = "#1E5DD8";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Stem + spinning yellow blade
      ctx.fillStyle = "#DF3B2E";
      ctx.fillRect(-2, -39, 4, 6);
      const bladeW = 4 + Math.abs(Math.cos(timeSec * (8 + speedRatio * 18))) * 15;
      roundRectPath(ctx, -bladeW, -41, bladeW * 2, 4.5, 2.2);
      ctx.fillStyle = "#F2B705";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (hatId === "cat") {
      // Sleek Comic Cat Ears
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(side * 4, -24);
        ctx.lineTo(side * 12, -37);
        ctx.lineTo(side * 13, -21);
        ctx.closePath();
        ctx.fillStyle = paint.primary;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(side * 6.5, -24);
        ctx.lineTo(side * 10.5, -32);
        ctx.lineTo(side * 11, -23);
        ctx.closePath();
        ctx.fillStyle = "#FF8B7D";
        ctx.fill();
      });
    } else if (hatId === "mohawk") {
      // Fiery Vermilion Helmet Crest
      ctx.beginPath();
      ctx.moveTo(-4, -26);
      ctx.lineTo(-2, -41);
      ctx.lineTo(3, -34);
      ctx.lineTo(8, -42);
      ctx.lineTo(7, -25);
      ctx.closePath();
      ctx.fillStyle = "#DF3B2E";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      // "visor": Classic aerodynamic top vent fin
      roundRectPath(ctx, -4, -30, 8, 6, 3);
      ctx.fillStyle = paint.accent;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draws active chaos/power-up visual status overlays directly onto the kart.
   */
  function drawStatusOverlay(ctx, status, timeSec) {
    if (status === "shield") {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, -10, 50, 40, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(30, 93, 216, 0.16)";
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1E5DD8";
      ctx.stroke();
      ctx.restore();
    } else if (status === "bomb") {
      // Ticking cartoon Hot Potato Bomb perched right on the rear deck!
      const bob = Math.sin(timeSec * 18) * 2.5;
      ctx.save();
      ctx.translate(22, -24 + bob);
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#262530";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Lit fuse & flashing spark
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.quadraticCurveTo(9, -16, 14, -12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -12, Math.sin(timeSec * 28) > 0 ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = Math.sin(timeSec * 28) > 0 ? "#F2B705" : "#DF3B2E";
      ctx.fill();
      ctx.restore();
    } else if (status === "spinout" || status === "reverse") {
      // Orbiting comic stars above the driver's head
      for (let i = 0; i < 3; i++) {
        const angle = timeSec * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(angle) * 24;
        const sy = -54 + Math.sin(angle) * 6;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = status === "reverse" ? "#7532B8" : "#F2B705";
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    } else if (status === "flat_tire") {
      // Comic smoke puffs drifting off the rear tire
      for (let i = 0; i < 3; i++) {
        const p = (timeSec * 1.4 + i * 0.33) % 1;
        ctx.beginPath();
        ctx.arc(30 + p * 18, 10 - p * 22, 4 + p * 6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(116, 112, 128, ${(1 - p) * 0.7})`;
        ctx.fill();
      }
    }
  }

  /**
   * Main entry point: draws a complete customized kart at (x, y) with perspective `scale`.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x - Horizontal center
   * @param {number} y - Ground contact baseline
   * @param {number} scale - Perspective scale (e.g., 1.0 for player kart, 0.3–0.8 for rivals)
   * @param {object} config - { chassis: "street", paint: "vermilion", hat: "visor" }
   * @param {object} state - { steer: 0, speedRatio: 0.5, status: "normal", timeSec: 0, name: "" }
   */
  function drawKart(ctx, x, y, scale, config = {}, state = {}) {
    const paint = window.TypeKartPalette.getPaintById(config.paint || "vermilion");
    const chassisId = config.chassis || "street";
    const hatId = config.hat || "visor";

    const steer = state.steer || 0;
    const speedRatio = state.speedRatio !== undefined ? state.speedRatio : 0.4;
    const status = state.status || "normal";
    const timeSec = state.timeSec || 0;

    const shrinkFactor = status === "shrunk" ? 0.58 : 1.0;
    const finalScale = scale * shrinkFactor;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(finalScale, finalScale);

    // Ground contact shadow (stays anchored on the asphalt even when hovering/bouncing)
    ctx.beginPath();
    ctx.ellipse(0, 4, 44, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(23, 22, 27, 0.28)";
    ctx.fill();

    // Subtle engine vibration / hover bob / flat-tire tilt
    const hoverLift = chassisId === "hover" ? -7 + Math.sin(timeSec * 5) * 3 : 0;
    const engineBounce = speedRatio > 0.1 ? Math.sin(timeSec * 28) * 1.1 : 0;
    ctx.translate(0, -16 + hoverLift + engineBounce);

    if (status === "spinout") {
      ctx.rotate(Math.sin(timeSec * 16) * 0.45);
    } else if (status === "flat_tire") {
      ctx.rotate(0.11);
    } else {
      ctx.rotate(steer * 0.08);
    }

    // 1. Rear tires (hover kart uses anti-grav rings instead of tires)
    if (chassisId !== "hover") {
      drawTire(ctx, -35, 8, 14, 24, timeSec * (1 + speedRatio * 3), false);
      drawTire(ctx, 35, 8, 14, 24, timeSec * (1 + speedRatio * 3), status === "flat_tire");
    }

    // 2. Exhaust & boost flames
    drawExhaust(ctx, speedRatio, status, timeSec);

    // 3. Driver & hat
    drawDriver(ctx, hatId, paint, steer, timeSec, speedRatio, status === "reverse");

    // 4. Chassis body
    drawChassis(ctx, chassisId, paint, timeSec);

    // 5. Chaos / Power-up visual overlay
    drawStatusOverlay(ctx, status, timeSec);

    // Optional clean overhead comic nameplate (for rivals on track)
    if (state.name) {
      ctx.save();
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      const textW = ctx.measureText(state.name).width;
      const pillW = textW + 14;
      roundRectPath(ctx, -pillW / 2, -80, pillW, 20, 6);
      ctx.fillStyle = "#FFFDF7";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.name, 0, -70);
      ctx.restore();
    }

    ctx.restore();
  }

  window.TypeKartRenderer = {
    CHASSIS_LIST,
    HAT_LIST,
    drawKart
  };
})();
