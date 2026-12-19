/**
 * public/js/assets/trackProps.js
 * ------------------------------
 * Real-time procedural pseudo-3D Mario Kart / OutRun comic racetrack renderer.
 * Draws sunlit Mediterranean-GP hills, curved asphalt with red/cream rumble curbs,
 * roadside pine trees & checkered banners, Rainbow Road Overdrive, and 3D-projected
 * floating Mystery Boxes ([ ? ]) & Cursed Mimic Boxes ([ ¿ ]) with Grab Words.
 */

(function () {
  const INK = "#17161B";

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /**
   * Draws a crisp cel-shaded comic cloud.
   */
  function drawCloud(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#FFFDF7";
    ctx.strokeStyle = "rgba(23, 22, 27, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, 8);
    ctx.arc(-16, 2, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(-2, -6, 15, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(16, 1, 11, Math.PI * 1.4, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws a comic cypress/pine tree along the trackside.
   */
  function drawRoadsideTree(ctx, x, y, scale) {
    if (scale < 0.08) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Trunk
    ctx.fillStyle = "#7D4E2D";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-6, -20, 12, 22);
    ctx.strokeRect(-6, -20, 12, 22);

    // Two layered comic pine tiers
    ctx.beginPath();
    ctx.moveTo(-26, -16);
    ctx.lineTo(0, -60);
    ctx.lineTo(26, -16);
    ctx.closePath();
    ctx.fillStyle = "#1B9A67";
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-20, -40);
    ctx.lineTo(0, -82);
    ctx.lineTo(20, -40);
    ctx.closePath();
    ctx.fillStyle = "#2BB67E";
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws a floating 3D-projected Mystery Box ([ ? ]) or Cursed Mimic Box ([ ¿ ])
   * directly on the left/right road lane with its mechanical-keycap Grab Word above.
   */
  function drawFloatingItemBox(ctx, x, y, scale, box) {
    if (scale < 0.14) return;
    const bob = Math.sin((box.timeSec || 0) * 6 + x) * 6 * scale;
    const size = 46 * scale;

    ctx.save();
    // Contact shadow on asphalt
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.52, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(23, 22, 27, 0.28)";
    ctx.fill();

    // Floating cube
    const cy = y - size * 0.85 + bob;
    ctx.translate(x, cy);

    const isMimic = Boolean(box.isMimic);
    const flickerTell = isMimic && Math.sin((box.timeSec || 0) * 9) > 0.65;

    // Hard comic offset shadow
    roundRect(ctx, -size / 2 + 3 * scale, -size / 2 + 3 * scale, size, size, 8 * scale);
    ctx.fillStyle = INK;
    ctx.fill();

    // Main golden cube body (subtle plum tint flicker on Mimic Boxes!)
    roundRect(ctx, -size / 2, -size / 2, size, size, 8 * scale);
    ctx.fillStyle = flickerTell ? "#E8C3F5" : "#F2B705";
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 2.6 * scale);
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner bright face
    const inset = size * 0.14;
    roundRect(ctx, -size / 2 + inset, -size / 2 + inset, size - inset * 2, size - inset * 2, 4 * scale);
    ctx.fillStyle = flickerTell ? "#F5D7F7" : "#FFE587";
    ctx.fill();

    // Question mark ("?" for real power-up, subtle inverted "¿" for Mimic Trap!)
    ctx.fillStyle = isMimic ? "#7532B8" : INK;
    ctx.font = `900 ${Math.round(size * 0.62)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isMimic ? "¿" : "?", 0, 1 * scale);

    // Floating Grab Word keycap pill directly above the box
    if (box.word && scale > 0.34) {
      const fontSize = Math.max(11, Math.min(18, Math.round(16 * scale)));
      ctx.font = `800 ${fontSize}px ui-monospace, Menlo, monospace`;
      const text = box.word.toUpperCase();
      const textW = ctx.measureText(text).width;
      const pillW = textW + 16;
      const pillH = fontSize + 10;
      const py = -size * 0.72 - pillH;

      // Keycap hard shadow
      roundRect(ctx, -pillW / 2, py + 3, pillW, pillH, 6);
      ctx.fillStyle = INK;
      ctx.fill();

      // Keycap body
      roundRect(ctx, -pillW / 2, py, pillW, pillH, 6);
      ctx.fillStyle = box.locked ? "#1B9A67" : "#FFFDF7";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = box.locked ? "#FFFDF7" : INK;
      ctx.fillText(text, 0, py + pillH / 2 + 0.5);
    }

    ctx.restore();
  }

  /**
   * Draws the entire sunlit comic pseudo-3D highway background & perspective track.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   * @param {object} opts - { distance, curve, overdrive, timeSec, itemBoxes[] }
   */
  function drawTrackScene(ctx, width, height, opts = {}) {
    const T = window.TypeKartPalette.UI_TOKENS;
    const BANDS = window.TypeKartPalette.OVERDRIVE_ROAD_BANDS;
    const distance = opts.distance || 0;
    const curve = opts.curve || 0;
    const overdrive = Boolean(opts.overdrive);
    const timeSec = opts.timeSec || 0;
    const horizonY = Math.round(height * 0.36);

    // 1. Sky backdrop (Sunlit Riviera Blue normally, rich warm Sunset Gold during Overdrive)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    if (overdrive) {
      skyGrad.addColorStop(0, "#DF3B2E");
      skyGrad.addColorStop(0.55, "#E96820");
      skyGrad.addColorStop(1, "#FFE587");
    } else {
      skyGrad.addColorStop(0, T.skyTop);
      skyGrad.addColorStop(1, T.skyHorizon);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 2);

    // Comic clouds drifting gently with curve parallax
    const cloudShift = -curve * 38;
    drawCloud(ctx, width * 0.18 + cloudShift, horizonY * 0.36, 0.85);
    drawCloud(ctx, width * 0.54 + cloudShift * 0.7, horizonY * 0.25, 1.05);
    drawCloud(ctx, width * 0.84 + cloudShift * 1.1, horizonY * 0.42, 0.75);

    // 2. Layered comic rolling hills along the horizon
    ctx.fillStyle = overdrive ? "#8D3D7B" : T.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width; x += 24) {
      const h = Math.sin((x + curve * 90) * 0.011) * 16 + 18;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = overdrive ? "#5A2464" : T.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= width; x += 20) {
      const h = Math.cos((x + curve * 140) * 0.017) * 10 + 10;
      ctx.lineTo(x, horizonY - h);
    }
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // Horizon ink line
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();

    // 3. Perspective-projected road strips (horizon -> bottom of viewport)
    const roadHeight = height - horizonY;
    const stripCount = 46;
    const roadsideProps = [];

    for (let i = 0; i < stripCount; i++) {
      const t0 = i / stripCount;
      const t1 = (i + 1) / stripCount;

      // Quadratic vertical spacing creates authentic OutRun / Mario Kart depth foreshortening
      const y0 = horizonY + t0 * t0 * roadHeight;
      const y1 = horizonY + t1 * t1 * roadHeight;
      const z = 1 / Math.max(0.04, t1);
      const worldZ = distance + z * 1.45;
      const stripeIndex = Math.floor(worldZ);
      const isAlt = stripeIndex % 2 === 0;

      // Road center bends smoothly with `curve`
      const bend0 = curve * Math.pow(1 - t0, 2.2) * width * 0.34;
      const bend1 = curve * Math.pow(1 - t1, 2.2) * width * 0.34;
      const cx0 = width * 0.5 + bend0;
      const cx1 = width * 0.5 + bend1;

      const halfW0 = width * (0.045 + t0 * 0.44);
      const halfW1 = width * (0.045 + t1 * 0.44);
      const curb0 = halfW0 * 0.13;
      const curb1 = halfW1 * 0.13;

      // Turf strip across full width
      ctx.fillStyle = overdrive
        ? (isAlt ? "#382257" : "#2B1845")
        : (isAlt ? T.turfLight : T.turfDark);
      ctx.fillRect(0, y0, width, Math.ceil(y1 - y0) + 1);

      // Left & right Grand Prix rumble curbs (red & warm cream)
      ctx.fillStyle = isAlt ? T.curbRed : T.curbCream;
      ctx.beginPath();
      ctx.moveTo(cx0 - halfW0 - curb0, y0);
      ctx.lineTo(cx0 + halfW0 + curb0, y0);
      ctx.lineTo(cx1 + halfW1 + curb1, y1 + 1);
      ctx.lineTo(cx1 - halfW1 - curb1, y1 + 1);
      ctx.closePath();
      ctx.fill();

      // Asphalt surface (or Sunset-Comic Rainbow Road during Overdrive!)
      ctx.fillStyle = overdrive
        ? BANDS[Math.abs(stripeIndex) % BANDS.length]
        : (isAlt ? T.asphaltLight : T.asphaltDark);
      ctx.beginPath();
      ctx.moveTo(cx0 - halfW0, y0);
      ctx.lineTo(cx0 + halfW0, y0);
      ctx.lineTo(cx1 + halfW1, y1 + 1);
      ctx.lineTo(cx1 - halfW1, y1 + 1);
      ctx.closePath();
      ctx.fill();

      // Crisp dashed lane dividers (3-lane Mario Kart layout)
      if (isAlt) {
        ctx.fillStyle = T.laneLine;
        [-0.33, 0.33].forEach((laneOffset) => {
          const lx0 = cx0 + halfW0 * laneOffset;
          const lx1 = cx1 + halfW1 * laneOffset;
          const lw0 = Math.max(1, halfW0 * 0.022);
          const lw1 = Math.max(1.5, halfW1 * 0.024);
          ctx.beginPath();
          ctx.moveTo(lx0 - lw0, y0);
          ctx.lineTo(lx0 + lw0, y0);
          ctx.lineTo(lx1 + lw1, y1 + 1);
          ctx.lineTo(lx1 - lw1, y1 + 1);
          ctx.closePath();
          ctx.fill();
        });
      }

      // Collect roadside comic pine trees at repeating worldZ milestones
      if (i % 7 === 3) {
        const treeScale = t1 * 0.85;
        roadsideProps.push({
          x: cx1 - halfW1 - curb1 - 24 * treeScale - 8,
          y: y1,
          scale: treeScale
        });
        roadsideProps.push({
          x: cx1 + halfW1 + curb1 + 24 * treeScale + 8,
          y: y1,
          scale: treeScale
        });
      }
    }

    // Draw roadside trees back-to-front
    for (const prop of roadsideProps) {
      drawRoadsideTree(ctx, prop.x, prop.y, prop.scale);
    }

    // 4. Draw any active 3D-projected Mystery / Cursed Mimic Boxes on the lanes
    if (Array.isArray(opts.itemBoxes)) {
      // Sort far-to-near so nearer boxes overlap cleanly
      const sorted = [...opts.itemBoxes].sort((a, b) => a.progress - b.progress);
      for (const box of sorted) {
        // box.progress: 0 (horizon) -> 1 (player kart)
        const p = Math.max(0.05, Math.min(1.05, box.progress));
        const y = horizonY + p * p * roadHeight;
        const bend = curve * Math.pow(1 - p, 2.2) * width * 0.34;
        const halfW = width * (0.045 + p * 0.44);
        const laneX = width * 0.5 + bend + (box.lane || 0) * halfW * 0.58;
        drawFloatingItemBox(ctx, laneX, y, p * 0.95, { ...box, timeSec });
      }
    }
  }

  window.TypeKartTrack = {
    drawTrackScene,
    drawFloatingItemBox
  };
})();
