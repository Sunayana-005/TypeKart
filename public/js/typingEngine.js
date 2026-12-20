/**
 * public/js/typingEngine.js
 * -------------------------
 * Inline-Special TYPEKART Typing Engine (Monkeytype-grade smoothness):
 *  - Caret lives INSIDE #words so letters & caret share one coordinate space (zero drift/lag!)
 *  - GPU-composited caret glide (translate3d + smooth cubic-bezier + solid-while-typing idle blink)
 *  - Smooth dt-normalized rAF exponential ribbon scrolling (zero transition-restart stutter at 150+ WPM)
 *  - 60fps GPU scaleX() special-word fuse bars (paused fairly during recovery override)
 *  - Reactive caret glow & micro letter-spring pop tied to typing flow/streak
 *  - Exact 5-char Net WPM (with live prefix responsiveness), Peak WPM, Accuracy %, 3s Rolling WPM & Consistency %
 *  - Recovery override ("reboot" / "patch") and Hot Potato Bomb 2-word pass counter
 *  - PC + Android Gboard + iOS Safari hidden <input> + Sentinel Space + IME guard + visualViewport
 */

(function () {
  const SENTINEL = " "; // Keeps hidden <input> non-empty so mobile Backspace always fires!
  const ROLLING_WINDOW_MS = 3000;
  const IDLE_BLINK_DELAY_MS = 520;
  // Critically damped springs: continuous velocity-carrying glide with zero stop-and-go!
  const CARET_SPRING_OMEGA = 20.0;
  const CARET_SIZE_OMEGA = 22.0;
  const SCROLL_SPRING_OMEGA = 11.5;

  function stepCriticallyDampedSpring(pos, vel, target, omega, dt) {
    const d = pos - target;
    const c = vel + omega * d;
    const e = Math.exp(-omega * dt);
    return {
      pos: target + (d + c * dt) * e,
      vel: (vel - omega * c * dt) * e
    };
  }

  function createTypingEngine(options) {
    const {
      inputEl,
      wordsWrapperEl,
      wordsEl,
      caretEl,
      tapOverlayEl,
      inlineAlertBarEl,
      inlineAlertIconEl,
      inlineAlertTextEl,
      inlineAlertKeycapEl,
      appShellEl,
      isMobileDevice,
      onKeystrokeSound,
      onProgressUpdate,
      onSpecialClaim,
      onSpecialDodge,
      onSpecialMiss,
      onBombPass,
      onRecoveryComplete
    } = options;

    // Ensure caret always shares the exact coordinate space of #words (zero drift!)
    if (caretEl && wordsEl && caretEl.parentElement !== wordsEl) {
      wordsEl.appendChild(caretEl);
    }

    // Transparent cross-device fairness: mobile thumb-typers get 1.35x speed parity
    const deviceParity = isMobileDevice ? 1.35 : 1.0;

    let active = false;
    let overdrive = false;
    let currentStatus = "normal"; // normal | boost | shield | spinout | shrunk | bomb | flat_tire | reverse

    // Inline token stream state
    let tokensData = [];
    let wordNodes = [];
    let activeWordIndex = 0;
    let currentTyped = "";
    let prevTypedLength = 0;
    let ignoreLeadingSpaceUntil = 0; // Prevents stray space after auto-claiming a special word
    let appendBatchCounter = 0;
    let isComposing = false;

    // Inline timed special word fuse state (elapsed-based so recovery cleanly pauses it!)
    let specialElapsedMs = 0;
    let specialFuseDurationMs = 0;
    let activeSpecialSnapshot = null; // { id, kind, lane, fuseRatio, word }

    // Recovery & Hot Potato Bomb state
    let recoveryWord = null;     // "reboot" (Blue Shell) or "patch" (Flat Tire)
    let bombWordsRemaining = 0;  // 2 clean words to pass Hot Potato Bomb
    let lastAlertSignature = "";

    // Continuous spring state for silky ribbon scroll & velocity-carrying caret glide
    let currentScrollX = 0;
    let scrollVelX = 0;
    let targetScrollX = 0;
    let caretX = 0;
    let caretVelX = 0;
    let targetCaretX = 0;
    let caretY = 0;
    let caretVelY = 0;
    let targetCaretY = 0;
    let caretH = 30;
    let caretVelH = 0;
    let targetCaretH = 30;
    let lastRenderedCaretX = -999;
    let lastRenderedCaretY = -999;
    let lastRenderedCaretH = -1;
    let lastRenderedScaleX = 1;
    let lastFrameTime = 0;
    let rafId = null;

    // Metrics
    let startTime = null;
    let totalKeystrokes = 0;
    let correctKeystrokes = 0;
    let correctCharsInWords = 0;
    let distance = 0;
    let peakWpm = 0;
    let currentStreak = 0;
    let lastKeyTime = 0;
    let recentCorrectTimes = [];
    let perSecondRawSamples = [];
    let charsInCurrentSecond = 0;

    let sampleInterval = null;
    let lastNetworkEmitAt = 0;
    let errorFlashTimer = null;
    let lastCaretFlowClass = "";

    // ==================== 1. METRICS & FLOW MULTIPLIER ====================

    function getRollingWpm(now = performance.now()) {
      const cutoff = now - ROLLING_WINDOW_MS;
      while (recentCorrectTimes.length > 0 && recentCorrectTimes[0] < cutoff) {
        recentCorrectTimes.shift();
      }
      return Math.round((recentCorrectTimes.length / 5) / (ROLLING_WINDOW_MS / 60000));
    }

    function getConsistencyPercent() {
      if (perSecondRawSamples.length < 2) return 100;
      const mean = perSecondRawSamples.reduce((a, b) => a + b, 0) / perSecondRawSamples.length;
      if (mean <= 0) return 0;
      const variance =
        perSecondRawSamples.reduce((sum, val) => sum + (val - mean) ** 2, 0) /
        perSecondRawSamples.length;
      return Math.max(0, Math.min(100, Math.round((1 - Math.sqrt(variance) / mean) * 100)));
    }

    function getFlowState(rollingWpm, now = performance.now()) {
      const stalled = lastKeyTime > 0 && now - lastKeyTime > 1500;
      const tSteady = isMobileDevice ? 20 : 25;
      const tSmooth = isMobileDevice ? 36 : 50;
      const tGod = isMobileDevice ? 55 : 75;

      if (stalled || rollingWpm < tSteady) {
        return { label: "Coasting (0.5x)", mult: 0.5, tier: 0, percent: Math.min(100, (rollingWpm / tGod) * 100) };
      }
      if (rollingWpm >= tGod && currentStreak >= 20) {
        return { label: "Full Throttle (2.0x)", mult: 2.0, tier: 2, percent: 100 };
      }
      if (rollingWpm >= tSmooth && currentStreak >= 10) {
        return { label: "Turbo Drift (1.5x)", mult: 1.5, tier: 1, percent: Math.min(100, (rollingWpm / tGod) * 100) };
      }
      return { label: "Steady (1.0x)", mult: 1.0, tier: 0, percent: Math.min(100, (rollingWpm / tGod) * 100) };
    }

    function getStatusSpeedFactor() {
      if (currentStatus === "spinout") return 0.35;
      if (currentStatus === "flat_tire" || currentStatus === "shrunk") return 0.62;
      if (currentStatus === "boost") return 1.38;
      return 1.0;
    }

    function getCurrentCorrectPrefixLen() {
      if (recoveryWord) return 0;
      const token = tokensData[activeWordIndex];
      if (!token) return 0;
      const target = token.text;
      let count = 0;
      for (let i = 0; i < currentTyped.length && i < target.length; i++) {
        if (currentTyped[i] === target[i]) count++;
        else break;
      }
      return count;
    }

    function getMetrics(now = performance.now()) {
      const rollingWpm = getRollingWpm(now);
      const flow = getFlowState(rollingWpm, now);
      if (rollingWpm > peakWpm) peakWpm = rollingWpm;

      const speedFactor = getStatusSpeedFactor() * (overdrive ? 1.18 : 1.0);
      const speedKmh = Math.min(250, Math.round(rollingWpm * 2.35 * deviceParity * speedFactor));

      const base = {
        distance: Math.round(distance),
        speedKmh,
        netWpm: 0,
        peakWpm,
        rollingWpm,
        accuracy: 100,
        consistency: 100,
        streak: currentStreak,
        flow,
        activeSpecial: activeSpecialSnapshot
      };

      if (!startTime) return base;

      const elapsedMinutes = Math.max((now - startTime) / 60000, 1 / 60);
      const liveCorrectChars = correctCharsInWords + getCurrentCorrectPrefixLen();
      const netWpm = Math.round((liveCorrectChars / 5) / elapsedMinutes);
      if (netWpm > peakWpm) peakWpm = netWpm;
      const accuracy =
        totalKeystrokes === 0
          ? 100
          : Math.round((correctKeystrokes / totalKeystrokes) * 100);

      base.netWpm = netWpm;
      base.peakWpm = peakWpm;
      base.accuracy = accuracy;
      base.consistency = getConsistencyPercent();
      return base;
    }

    // ==================== 2. ZERO-LAG INLINE TOKEN DOM ====================

    function buildWordNode(token) {
      const wordEl = document.createElement("div");
      const isSpecial = token.kind !== "road";
      wordEl.className = isSpecial
        ? `word is-special is-${token.kind}`
        : "word";

      if (isSpecial) {
        const badge = document.createElement("span");
        badge.className = "word-badge";
        badge.textContent = token.kind === "bait" ? "¿" : "?";
        wordEl.appendChild(badge);
      }

      const letterSpans = [];
      for (let c = 0; c < token.text.length; c++) {
        const span = document.createElement("span");
        span.className = "letter untyped";
        span.textContent = token.text[c];
        wordEl.appendChild(span);
        letterSpans.push(span);
      }

      wordEl._letterSpans = letterSpans;
      wordEl._extraSpans = [];
      wordEl._fuseFillEl = null;

      if (isSpecial) {
        const track = document.createElement("span");
        track.className = "word-fuse-track";
        const fill = document.createElement("span");
        fill.className = "word-fuse-fill";
        fill.style.transform = "scaleX(1)";
        track.appendChild(fill);
        wordEl.appendChild(track);
        wordEl._fuseFillEl = fill;
      }

      return wordEl;
    }

    function renderTokenStream() {
      // Detach caret before clearing #words so it is never destroyed
      if (caretEl && caretEl.parentElement === wordsEl) {
        wordsEl.removeChild(caretEl);
      }
      wordsEl.innerHTML = "";
      wordNodes = [];

      const fragment = document.createDocumentFragment();
      for (let i = 0; i < tokensData.length; i++) {
        const node = buildWordNode(tokensData[i]);
        if (i === 0) node.classList.add("is-active");
        fragment.appendChild(node);
        wordNodes.push(node);
      }

      wordsEl.appendChild(fragment);
      if (caretEl) wordsEl.appendChild(caretEl);

      currentScrollX = 0;
      scrollVelX = 0;
      targetScrollX = 0;
      wordsEl.style.transform = "translate3d(0, 0, 0)";
      updateCaretAndScroll(true);
    }

    function syncActiveWordDom(typed, popIndex = -1) {
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];
      if (!token || !wordEl) return;

      const target = token.text;
      const letters = wordEl._letterSpans;
      const extras = wordEl._extraSpans;

      // Trim unused extra letters
      const neededExtras = Math.min(6, Math.max(0, typed.length - target.length));
      while (extras.length > neededExtras) {
        const removed = extras.pop();
        removed.remove();
      }

      // O(1) class updates for each target character
      for (let i = 0; i < target.length; i++) {
        const span = letters[i];
        if (!span) continue;
        if (i < typed.length) {
          const isOk = typed[i] === target[i];
          const nextCls = isOk ? "letter correct" : "letter incorrect";
          if (i === popIndex && isOk) {
            span.className = "letter correct just-typed";
          } else if (span.className !== nextCls && !(i === popIndex && span.classList.contains("just-typed"))) {
            span.className = nextCls;
          }
        } else if (span.className !== "letter untyped") {
          span.className = "letter untyped";
        }
      }

      // Append extra typo letters before the fuse track if present
      const insertBeforeEl = wordEl._fuseFillEl ? wordEl._fuseFillEl.parentElement : null;
      for (let i = 0; i < neededExtras; i++) {
        let span = extras[i];
        if (!span) {
          span = document.createElement("span");
          span.className = "letter extra";
          if (insertBeforeEl) {
            wordEl.insertBefore(span, insertBeforeEl);
          } else {
            wordEl.appendChild(span);
          }
          extras.push(span);
        }
        const ch = typed[target.length + i];
        if (span.textContent !== ch) span.textContent = ch;
      }
    }

    function renderKeycapWordSpans(targetWord, typed) {
      let html = "";
      for (let i = 0; i < targetWord.length; i++) {
        let cls = "letter untyped";
        if (i < typed.length) {
          cls = typed[i] === targetWord[i] ? "letter correct" : "letter incorrect";
        }
        html += `<span class="${cls}">${targetWord[i].toUpperCase()}</span>`;
      }
      return html;
    }

    function updateInlineAlertBar() {
      if (!inlineAlertBarEl) return;
      const icons = window.TypeKartIcons;
      const currentToken = tokensData[activeWordIndex];

      // Priority 1: Recovery Word ("reboot" after Blue Shell, or "patch" after Flat Tire)
      if (recoveryWord) {
        const sig = `rec:${recoveryWord}:${currentTyped}`;
        if (sig === lastAlertSignature) return;
        lastAlertSignature = sig;

        inlineAlertBarEl.classList.remove("hidden", "is-powerup-alert");
        inlineAlertBarEl.classList.add("is-trap-alert");
        if (icons) {
          const iconKey = recoveryWord === "patch" ? "curse_flat_tire" : "blue_shell";
          if (inlineAlertIconEl.dataset.icon !== iconKey) {
            inlineAlertIconEl.innerHTML = icons.getIconSvg(iconKey, 26);
            inlineAlertIconEl.dataset.icon = iconKey;
          }
        }
        inlineAlertTextEl.textContent =
          recoveryWord === "patch" ? "Flat Tire! Type:" : "Blue Shell Spinout! Type:";
        inlineAlertKeycapEl.classList.remove("hidden");
        inlineAlertKeycapEl.innerHTML = renderKeycapWordSpans(recoveryWord, currentTyped);
        return;
      }

      // Priority 2: Holding Hot Potato Bomb
      if (bombWordsRemaining > 0) {
        const sig = `bomb:${bombWordsRemaining}`;
        if (sig === lastAlertSignature) return;
        lastAlertSignature = sig;

        inlineAlertBarEl.classList.remove("hidden", "is-powerup-alert");
        inlineAlertBarEl.classList.add("is-trap-alert");
        if (icons && inlineAlertIconEl.dataset.icon !== "curse_bomb") {
          inlineAlertIconEl.innerHTML = icons.getIconSvg("curse_bomb", 26);
          inlineAlertIconEl.dataset.icon = "curse_bomb";
        }
        inlineAlertTextEl.textContent = `Hot Potato Bomb! Type ${bombWordsRemaining} clean ${
          bombWordsRemaining === 1 ? "word" : "words"
        } to pass it!`;
        inlineAlertKeycapEl.classList.remove("hidden");
        inlineAlertKeycapEl.textContent = `${bombWordsRemaining} LEFT`;
        return;
      }

      // Priority 3: Active Inline Timed Special Word (shows quick Space-to-dodge cue!)
      if (active && currentToken && currentToken.kind !== "road") {
        const isBait = currentToken.kind === "bait";
        const sig = `sp:${currentToken.id}:${currentToken.kind}`;
        if (sig === lastAlertSignature) return;
        lastAlertSignature = sig;

        inlineAlertBarEl.classList.remove("hidden");
        inlineAlertBarEl.classList.toggle("is-trap-alert", isBait);
        inlineAlertBarEl.classList.toggle("is-powerup-alert", !isBait);
        const iconKey = isBait ? "mimic_box" : "mystery_box";
        if (icons && inlineAlertIconEl.dataset.icon !== iconKey) {
          inlineAlertIconEl.innerHTML = icons.getIconSvg(iconKey, 26);
          inlineAlertIconEl.dataset.icon = iconKey;
        }
        inlineAlertTextEl.textContent = isBait
          ? "Easy Bait! Type to gamble — or tap SPACE to dodge"
          : "Power-Up! Finish fast to hit 1st — or SPACE to skip";
        inlineAlertKeycapEl.classList.add("hidden");
        return;
      }

      if (lastAlertSignature !== "hidden") {
        lastAlertSignature = "hidden";
        inlineAlertBarEl.classList.add("hidden");
      }
    }

    function updateCaretVisualState(now = performance.now()) {
      if (!caretEl) return;
      caretEl.classList.toggle("is-hidden", Boolean(recoveryWord));

      const isIdle = !lastKeyTime || now - lastKeyTime > IDLE_BLINK_DELAY_MS;
      caretEl.classList.toggle("is-idle", isIdle);

      const token = tokensData[activeWordIndex];
      const isSpecial = token && token.kind !== "road";
      caretEl.classList.toggle("is-powerup", Boolean(isSpecial && token.kind === "powerup"));
      caretEl.classList.toggle("is-bait", Boolean(isSpecial && token.kind === "bait"));

      let flowCls = "";
      if (!isSpecial) {
        const flow = getFlowState(getRollingWpm(now), now);
        if (flow.tier === 2) flowCls = "is-flow-high";
        else if (flow.tier === 1) flowCls = "is-flow-mid";
      }
      if (flowCls !== lastCaretFlowClass) {
        if (lastCaretFlowClass) caretEl.classList.remove(lastCaretFlowClass);
        if (flowCls) caretEl.classList.add(flowCls);
        lastCaretFlowClass = flowCls;
      }
    }

    function flashCaretError() {
      if (!caretEl) return;
      caretEl.classList.add("is-error");
      clearTimeout(errorFlashTimer);
      errorFlashTimer = setTimeout(() => {
        caretEl.classList.remove("is-error");
      }, 150);
    }

    function updateCaretAndScroll(instant = false) {
      const wordEl = wordNodes[activeWordIndex];
      const token = tokensData[activeWordIndex];
      if (!wordEl || !token || !caretEl) return;

      const shownTypedLen = recoveryWord ? 0 : currentTyped.length;
      const letters = wordEl._letterSpans;
      const extras = wordEl._extraSpans;
      const totalLen = letters.length + extras.length;

      let refSpan = null;
      let caretOffsetInsideWord = 0;

      if (shownTypedLen < letters.length) {
        refSpan = letters[shownTypedLen];
        caretOffsetInsideWord = refSpan.offsetLeft;
      } else if (shownTypedLen < totalLen) {
        refSpan = extras[shownTypedLen - letters.length];
        caretOffsetInsideWord = refSpan.offsetLeft;
      } else if (extras.length > 0) {
        refSpan = extras[extras.length - 1];
        caretOffsetInsideWord = refSpan.offsetLeft + refSpan.offsetWidth;
      } else if (letters.length > 0) {
        refSpan = letters[letters.length - 1];
        caretOffsetInsideWord = refSpan.offsetLeft + refSpan.offsetWidth;
      }

      // Measure real glyph box height & vertical center inside #words (works on PC, mobile & bordered special words!)
      const nextCaretX = wordEl.offsetLeft + wordEl.clientLeft + caretOffsetInsideWord;
      let nextCaretH = 30;
      let nextCaretY = Math.round((wordsEl.offsetHeight - nextCaretH) / 2);
      if (refSpan && refSpan.offsetHeight > 0) {
        nextCaretH = Math.round(refSpan.offsetHeight * 0.94);
        nextCaretY = Math.round(
          wordEl.offsetTop + wordEl.clientTop + refSpan.offsetTop + (refSpan.offsetHeight - nextCaretH) / 2
        );
      }

      // Target scroll keeps the active caret comfortably at 34% across so upcoming words stay clear
      const anchorX = Math.round(wordsWrapperEl.clientWidth * 0.34);
      targetCaretX = nextCaretX;
      targetCaretY = nextCaretY;
      targetCaretH = nextCaretH;
      targetScrollX = Math.max(0, nextCaretX - anchorX);

      if (instant) {
        currentScrollX = targetScrollX;
        scrollVelX = 0;
        caretX = targetCaretX;
        caretVelX = 0;
        caretY = targetCaretY;
        caretVelY = 0;
        caretH = targetCaretH;
        caretVelH = 0;
        applyTransforms(1);
      }

      updateCaretVisualState();
    }

    function applyTransforms(stretchX = 1) {
      wordsEl.style.transform = `translate3d(${-currentScrollX.toFixed(2)}px, 0, 0)`;

      const rx = Math.round(caretX * 100) / 100;
      const ry = Math.round(caretY * 100) / 100;
      const rh = Math.round(caretH * 10) / 10;
      const rs = Math.round(stretchX * 1000) / 1000;

      if (
        rx !== lastRenderedCaretX ||
        ry !== lastRenderedCaretY ||
        rs !== lastRenderedScaleX
      ) {
        caretEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) scaleX(${rs})`;
        lastRenderedCaretX = rx;
        lastRenderedCaretY = ry;
        lastRenderedScaleX = rs;
      }
      if (rh !== lastRenderedCaretH) {
        caretEl.style.height = `${rh}px`;
        lastRenderedCaretH = rh;
      }
    }

    function triggerWordShake(wordEl) {
      if (!wordEl) return;
      wordEl.classList.remove("shake");
      requestAnimationFrame(() => {
        if (wordEl.isConnected) wordEl.classList.add("shake");
      });
    }

    function triggerWordCompleteGlow(wordEl) {
      if (!wordEl) return;
      wordEl.classList.add("just-completed");
      setTimeout(() => wordEl.classList.remove("just-completed"), 240);
    }

    // ==================== 3. INLINE SPECIAL WORD FUSE & ADVANCE ====================

    function armCurrentTokenIfSpecial() {
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];

      wordsWrapperEl.classList.remove("has-special-powerup", "has-special-bait");

      if (!active || !token || token.kind === "road") {
        specialElapsedMs = 0;
        specialFuseDurationMs = 0;
        activeSpecialSnapshot = null;
        updateInlineAlertBar();
        return;
      }

      // Tight chaotic fuse (even tighter during Final-15s Rainbow Overdrive!)
      specialElapsedMs = 0;
      specialFuseDurationMs = Math.round(token.fuseMs * (overdrive ? 0.85 : 1.0));
      activeSpecialSnapshot = {
        id: token.id,
        kind: token.kind,
        lane: token.lane || 0,
        fuseRatio: 1,
        word: token.text
      };

      wordsWrapperEl.classList.add(
        token.kind === "bait" ? "has-special-bait" : "has-special-powerup"
      );

      if (wordEl && wordEl._fuseFillEl) {
        wordEl._fuseFillEl.style.transform = "scaleX(1)";
        wordEl._fuseFillEl.classList.remove("urgent");
      }

      updateInlineAlertBar();
    }

    function appendMoreTokens() {
      if (!window.WordGenerator) return;
      appendBatchCounter++;
      const more = window.WordGenerator.generateInlineWordStream(
        Date.now() + appendBatchCounter * 7919,
        90
      );
      const startIdx = tokensData.length;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < more.length; i++) {
        const tok = more[i];
        // Guarantee globally unique IDs so roomManager claimedGateIds never collides
        if (tok.kind !== "road") {
          tok.id = `sp-x${appendBatchCounter}-${i}`;
        } else {
          tok.id = `w-${startIdx + i}`;
        }
        tokensData.push(tok);
        const node = buildWordNode(tok);
        frag.appendChild(node);
        wordNodes.push(node);
      }
      wordsEl.appendChild(frag);
    }

    function advanceToNextWord(resultClass = null) {
      const prevNode = wordNodes[activeWordIndex];
      if (prevNode) {
        prevNode.classList.remove("is-active");
        prevNode.classList.add("is-past");
        if (resultClass) prevNode.classList.add(resultClass);
      }

      activeWordIndex++;
      currentTyped = "";
      prevTypedLength = 0;
      specialElapsedMs = 0;
      specialFuseDurationMs = 0;
      activeSpecialSnapshot = null;

      // Append fresh inline procedural tokens if a superhuman typist nears the end
      if (activeWordIndex >= tokensData.length - 30) {
        appendMoreTokens();
      }

      const nextNode = wordNodes[activeWordIndex];
      if (nextNode) nextNode.classList.add("is-active");

      armCurrentTokenIfSpecial();
      updateCaretAndScroll(false);
    }

    function animationLoop(ts) {
      if (!active) {
        rafId = null;
        return;
      }

      const dtMs = lastFrameTime > 0 ? Math.min(50, Math.max(0, ts - lastFrameTime)) : 16.67;
      const dtSec = dtMs / 1000;
      lastFrameTime = ts;

      // 1. Velocity-carrying critically damped springs for BOTH caret & ribbon scroll (zero stop-start!)
      if (Math.abs(targetScrollX - currentScrollX) > 0.05 || Math.abs(scrollVelX) > 0.5) {
        const s = stepCriticallyDampedSpring(currentScrollX, scrollVelX, targetScrollX, SCROLL_SPRING_OMEGA, dtSec);
        currentScrollX = s.pos;
        scrollVelX = s.vel;
      } else {
        currentScrollX = targetScrollX;
        scrollVelX = 0;
      }

      if (Math.abs(targetCaretX - caretX) > 0.05 || Math.abs(caretVelX) > 0.5) {
        const cx = stepCriticallyDampedSpring(caretX, caretVelX, targetCaretX, CARET_SPRING_OMEGA, dtSec);
        caretX = cx.pos;
        caretVelX = cx.vel;
      } else {
        caretX = targetCaretX;
        caretVelX = 0;
      }

      if (Math.abs(targetCaretY - caretY) > 0.05 || Math.abs(caretVelY) > 0.5) {
        const cy = stepCriticallyDampedSpring(caretY, caretVelY, targetCaretY, CARET_SIZE_OMEGA, dtSec);
        caretY = cy.pos;
        caretVelY = cy.vel;
      } else {
        caretY = targetCaretY;
        caretVelY = 0;
      }

      if (Math.abs(targetCaretH - caretH) > 0.05 || Math.abs(caretVelH) > 0.5) {
        const ch = stepCriticallyDampedSpring(caretH, caretVelH, targetCaretH, CARET_SIZE_OMEGA, dtSec);
        caretH = ch.pos;
        caretVelH = ch.vel;
      } else {
        caretH = targetCaretH;
        caretVelH = 0;
      }

      // Subtle liquid motion stretch proportional to horizontal glide velocity
      const stretchX = 1 + Math.min(0.42, Math.abs(caretVelX) / 1050);
      applyTransforms(stretchX);

      // 2. Smooth 60fps GPU scaleX() special-word fuse bar (paused while recovering!)
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];
      if (token && token.kind !== "road" && !recoveryWord && specialFuseDurationMs > 0) {
        specialElapsedMs += dtMs;
        const ratio = Math.max(0, 1 - specialElapsedMs / specialFuseDurationMs);

        activeSpecialSnapshot = {
          id: token.id,
          kind: token.kind,
          lane: token.lane || 0,
          fuseRatio: ratio,
          word: token.text
        };

        if (wordEl && wordEl._fuseFillEl) {
          wordEl._fuseFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
          wordEl._fuseFillEl.classList.toggle("urgent", ratio < 0.35);
        }

        if (ratio <= 0) {
          const missedToken = token;
          resetInputBuffer("");
          advanceToNextWord("is-missed");
          if (onSpecialMiss) onSpecialMiss(missedToken);
          emitProgress(true);
        }
      }

      // 3. Keep caret idle blink / flow color responsive
      updateCaretVisualState(ts);

      // 4. Throttled network/HUD telemetry emit (~8Hz)
      emitProgress(false);

      rafId = requestAnimationFrame(animationLoop);
    }

    function completeCurrentWord(submittedWord) {
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];
      if (!token || !wordEl) return;

      syncActiveWordDom(submittedWord);
      const isPerfect = submittedWord === token.text;
      const now = performance.now();

      if (token.kind !== "road") {
        // Inline Special Word completed cleanly!
        if (isPerfect) {
          correctCharsInWords += token.text.length + 1;
          recentCorrectTimes.push(now);
          charsInCurrentSecond++;
          const speedFactor = getStatusSpeedFactor() * (overdrive ? 1.45 : 1.0);
          distance += Math.max(16, (token.text.length + 2) * 5.6 * deviceParity * speedFactor);
          const claimedToken = token;
          ignoreLeadingSpaceUntil = now + 220;
          resetInputBuffer("");
          triggerWordCompleteGlow(wordEl);
          advanceToNextWord("is-claimed");
          if (onSpecialClaim) onSpecialClaim(claimedToken);
          emitProgress(true);
          return;
        } else {
          // Submitted with a typo -> fizzle / miss cleanly
          currentStreak = 0;
          triggerWordShake(wordEl);
          flashCaretError();
          const missedToken = token;
          resetInputBuffer("");
          advanceToNextWord("is-missed");
          if (onSpecialMiss) onSpecialMiss(missedToken);
          emitProgress(true);
          return;
        }
      }

      // Standard Road Word completion
      if (isPerfect) {
        correctCharsInWords += token.text.length + 1;
        recentCorrectTimes.push(now);
        charsInCurrentSecond++;

        const metrics = getMetrics(now);
        const speedFactor = getStatusSpeedFactor() * (overdrive ? 1.45 : 1.0);
        const gainMeters = (token.text.length + 1) * 4.8 * metrics.flow.mult * deviceParity * speedFactor;
        distance += Math.max(8, gainMeters);
        triggerWordCompleteGlow(wordEl);

        if (bombWordsRemaining > 0) {
          bombWordsRemaining--;
          if (bombWordsRemaining === 0 && onBombPass) {
            onBombPass();
          }
          updateInlineAlertBar();
        }
      } else {
        currentStreak = 0;
        triggerWordShake(wordEl);
        flashCaretError();
      }

      advanceToNextWord(null);
      emitProgress(true);
    }

    // ==================== 4. HIDDEN INPUT + SENTINEL SPACE (PC + MOBILE) ====================

    function moveInputCaretToEnd() {
      if (isComposing) return;
      const end = inputEl.value.length;
      try {
        inputEl.setSelectionRange(end, end);
      } catch (_err) {}
    }

    function resetInputBuffer(text = "") {
      if (isComposing) return;
      inputEl.value = SENTINEL + text;
      moveInputCaretToEnd();
    }

    function focusInput() {
      inputEl.focus({ preventScroll: true });
      wordsWrapperEl.classList.add("focused");
      if (tapOverlayEl) tapOverlayEl.classList.add("hidden");
      moveInputCaretToEnd();
    }

    function scoreNewCharacters(piece, startFrom, targetText, now) {
      let lastOk = true;
      let popIdx = -1;
      for (let k = startFrom; k < piece.length; k++) {
        totalKeystrokes++;
        charsInCurrentSecond++;
        const ok = targetText[k] !== undefined && piece[k] === targetText[k];
        lastOk = ok;
        if (ok) {
          correctKeystrokes++;
          currentStreak++;
          recentCorrectTimes.push(now);
          popIdx = k;
          if (onKeystrokeSound) onKeystrokeSound(true, currentStreak, currentStatus === "shrunk");
        } else {
          currentStreak = 0;
          triggerWordShake(wordNodes[activeWordIndex]);
          flashCaretError();
          if (onKeystrokeSound) onKeystrokeSound(false, 0, currentStatus === "shrunk");
        }
      }
      if (piece.length > startFrom) {
        lastKeyTime = now;
      }
      return { lastOk, popIdx };
    }

    function handleInputEvent() {
      if (!active) {
        resetInputBuffer("");
        return;
      }

      const raw = inputEl.value;
      const now = performance.now();

      // Backspace / Ctrl+Backspace at char 0 deleted the sentinel space -> restore cleanly
      if (raw.length === 0) {
        currentTyped = "";
        prevTypedLength = 0;
        if (recoveryWord) {
          updateInlineAlertBar();
        } else {
          syncActiveWordDom("");
          updateCaretAndScroll(false);
        }
        resetInputBuffer("");
        return;
      }

      // Safely strip sentinel even if cursor drifted before it
      const typedRaw = raw.startsWith(SENTINEL) ? raw.slice(1) : raw;
      const normalized = typedRaw.toLowerCase();

      // --- MODE A: RECOVERY WORD OVERRIDE ("reboot" / "patch") ---
      if (recoveryWord) {
        const clean = normalized.trim();
        if (!startTime && clean.length > 0) startTime = now;

        if (clean.length > prevTypedLength) {
          const idx = clean.length - 1;
          const ok = recoveryWord[idx] === clean[idx];
          if (onKeystrokeSound) onKeystrokeSound(ok, currentStreak, currentStatus === "shrunk");
          lastKeyTime = now;
        }

        currentTyped = clean;
        prevTypedLength = clean.length;
        updateInlineAlertBar();

        if (clean === recoveryWord) {
          recoveryWord = null;
          currentTyped = "";
          prevTypedLength = 0;
          resetInputBuffer("");
          syncActiveWordDom("");
          updateInlineAlertBar();
          updateCaretAndScroll(false);
          if (onRecoveryComplete) onRecoveryComplete();
        }
        return;
      }

      const currentToken = tokensData[activeWordIndex];
      if (!currentToken) return;

      // Grace window: swallow a reflex Space right after auto-claiming an inline special word!
      if (normalized === " " && currentTyped === "" && now < ignoreLeadingSpaceUntil) {
        resetInputBuffer("");
        return;
      }

      // --- MODE B: TAP SPACE AT CHAR 0 ON AN INLINE SPECIAL WORD TO SWERVE / DODGE! ---
      if (
        currentToken.kind !== "road" &&
        currentTyped === "" &&
        normalized.startsWith(" ")
      ) {
        const dodgedToken = currentToken;
        resetInputBuffer("");
        advanceToNextWord("is-dodged");
        if (onSpecialDodge) onSpecialDodge(dodgedToken);
        emitProgress(true);
        return;
      }

      // --- MODE C: WORD SUBMISSION ON SPACEBAR (also handles rapid multi-char bursts!) ---
      if (normalized.includes(" ")) {
        const parts = normalized.split(" ");
        let isFirst = true;
        for (let i = 0; i < parts.length - 1; i++) {
          const piece = parts[i].trim();
          if (piece.length === 0) continue;
          const tok = tokensData[activeWordIndex];
          if (!tok) break;
          if (!startTime) startTime = now;
          const scoreStart = isFirst ? prevTypedLength : 0;
          isFirst = false;
          if (piece.length > scoreStart) {
            scoreNewCharacters(piece, scoreStart, tok.text, now);
          }
          completeCurrentWord(piece);
        }

        const rem = parts[parts.length - 1];
        const nextTok = tokensData[activeWordIndex];
        let popIdx = -1;
        if (nextTok && rem.length > 0) {
          if (!startTime) startTime = now;
          const res = scoreNewCharacters(rem, 0, nextTok.text, now);
          popIdx = res.popIdx;
        }

        currentTyped = rem;
        prevTypedLength = rem.length;
        syncActiveWordDom(currentTyped, popIdx);
        updateCaretAndScroll(false);
        resetInputBuffer(currentTyped);
        return;
      }

      if (!startTime && normalized.length > 0) startTime = now;

      const targetText = currentToken.text;
      let popIdx = -1;
      if (normalized.length > prevTypedLength) {
        const res = scoreNewCharacters(normalized, prevTypedLength, targetText, now);
        popIdx = res.popIdx;
      }

      currentTyped = normalized;
      prevTypedLength = normalized.length;
      syncActiveWordDom(currentTyped, popIdx);
      updateCaretAndScroll(false);

      // Instant auto-claim the moment the final letter of an inline timed special word matches!
      if (currentToken.kind !== "road" && normalized === targetText) {
        completeCurrentWord(normalized);
        return;
      }

      emitProgress(false);
    }

    // ==================== 5. VIEWPORT & LISTENERS ====================

    function emitProgress(force) {
      if (!onProgressUpdate) return;
      const now = performance.now();
      if (!force && now - lastNetworkEmitAt < 95) return;
      lastNetworkEmitAt = now;
      onProgressUpdate(getMetrics(now));
    }

    function syncMobileViewport() {
      if (!window.visualViewport || !appShellEl) return;
      if (window.innerWidth > 720) {
        appShellEl.style.height = "";
        appShellEl.style.transform = "";
        return;
      }
      const { height, offsetTop } = window.visualViewport;
      appShellEl.style.height = `${Math.round(height)}px`;
      appShellEl.style.transform = `translateY(${Math.round(offsetTop)}px)`;
      if (active) updateCaretAndScroll(true);
    }

    inputEl.addEventListener("input", handleInputEvent);
    inputEl.addEventListener("compositionstart", () => {
      isComposing = true;
    });
    inputEl.addEventListener("compositionend", () => {
      isComposing = false;
      handleInputEvent();
    });
    // Keep hidden input cursor pinned at the end so ArrowLeft/Home never corrupts SENTINEL
    inputEl.addEventListener("keydown", (e) => {
      if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "Home" ||
        e.key === "End"
      ) {
        e.preventDefault();
        moveInputCaretToEnd();
      }
    });
    inputEl.addEventListener("blur", () => {
      wordsWrapperEl.classList.remove("focused");
      if (active && tapOverlayEl) tapOverlayEl.classList.remove("hidden");
    });
    wordsWrapperEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      focusInput();
    });

    window.addEventListener("keydown", (e) => {
      if (!active || document.activeElement === inputEl) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.length === 1 || e.key === "Backspace") focusInput();
    });

    window.addEventListener("resize", () => {
      syncMobileViewport();
      if (active) updateCaretAndScroll(true);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncMobileViewport);
      window.visualViewport.addEventListener("scroll", syncMobileViewport);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (tokensData.length > 0) updateCaretAndScroll(true);
      });
    }

    // ==================== 6. PUBLIC CONTROLLER API ====================

    function prepareMatch(seed, matchDurationMs = 60000) {
      stop();
      const streamCount = Math.max(260, Math.round((matchDurationMs / 60000) * 180));
      tokensData = window.WordGenerator.generateInlineWordStream(seed, streamCount);
      activeWordIndex = 0;
      currentTyped = "";
      prevTypedLength = 0;
      ignoreLeadingSpaceUntil = 0;
      appendBatchCounter = 0;
      isComposing = false;
      specialElapsedMs = 0;
      specialFuseDurationMs = 0;
      activeSpecialSnapshot = null;
      recoveryWord = null;
      bombWordsRemaining = 0;
      lastAlertSignature = "";
      overdrive = false;
      currentStatus = "normal";

      startTime = null;
      totalKeystrokes = 0;
      correctKeystrokes = 0;
      correctCharsInWords = 0;
      distance = 0;
      peakWpm = 0;
      currentStreak = 0;
      lastKeyTime = 0;
      recentCorrectTimes = [];
      perSecondRawSamples = [];
      charsInCurrentSecond = 0;

      renderTokenStream();
      updateInlineAlertBar();
      resetInputBuffer("");
      syncMobileViewport();
    }

    function start() {
      active = true;
      lastFrameTime = 0;
      resetInputBuffer("");
      focusInput();
      armCurrentTokenIfSpecial();
      updateCaretAndScroll(true);

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(animationLoop);

      clearInterval(sampleInterval);
      sampleInterval = setInterval(() => {
        if (!active || !startTime) return;
        perSecondRawSamples.push(Math.round((charsInCurrentSecond / 5) * 60));
        charsInCurrentSecond = 0;
      }, 1000);
    }

    function stop() {
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      clearInterval(sampleInterval);
      sampleInterval = null;
      clearTimeout(errorFlashTimer);
      activeSpecialSnapshot = null;
      lastAlertSignature = "";
      wordsWrapperEl.classList.remove("has-special-powerup", "has-special-bait");
      if (tapOverlayEl) tapOverlayEl.classList.add("hidden");
      if (inlineAlertBarEl) inlineAlertBarEl.classList.add("hidden");
      if (caretEl) caretEl.classList.add("is-idle");
    }

    function setOverdrive(enabled) {
      overdrive = Boolean(enabled);
    }

    function setStatus(status) {
      const next = status || "normal";
      if (next === currentStatus) return;
      currentStatus = next;

      if (currentStatus === "normal") {
        const hadRecovery = Boolean(recoveryWord);
        recoveryWord = null;
        bombWordsRemaining = 0;
        for (let i = 0; i < wordNodes.length; i++) {
          wordNodes[i].classList.remove("cursed-wobble");
        }
        if (hadRecovery) {
          currentTyped = "";
          prevTypedLength = 0;
          resetInputBuffer("");
          syncActiveWordDom("");
          updateCaretAndScroll(true);
        }
        updateInlineAlertBar();
      }
    }

    function triggerRecovery(word) {
      recoveryWord = word;
      currentTyped = "";
      prevTypedLength = 0;
      resetInputBuffer("");
      syncActiveWordDom("");
      updateInlineAlertBar();
      updateCaretVisualState();
    }

    function triggerHotBomb() {
      bombWordsRemaining = 2;
      updateInlineAlertBar();
    }

    function applyReverseWobble(durationMs = 4200) {
      const targets = [wordNodes[activeWordIndex + 1], wordNodes[activeWordIndex + 2]].filter(Boolean);
      targets.forEach((el) => el.classList.add("cursed-wobble"));
      setTimeout(() => {
        targets.forEach((el) => el.classList.remove("cursed-wobble"));
      }, durationMs);
    }

    function addBonusDistance(meters) {
      distance += meters;
      emitProgress(true);
    }

    return {
      prepareMatch,
      start,
      stop,
      focusInput,
      setOverdrive,
      setStatus,
      triggerRecovery,
      triggerHotBomb,
      applyReverseWobble,
      addBonusDistance,
      getMetrics
    };
  }

  window.createTypingEngine = createTypingEngine;
})();
