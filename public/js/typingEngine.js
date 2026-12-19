/**
 * public/js/typingEngine.js
 * -------------------------
 * Inline-Special TYPEKART Typing Engine:
 *  - Monkeytype-style O(1) DOM letter diffing + GPU caret (translate3d)
 *  - Always-centered horizontal floating ribbon directly above the player's kart
 *  - Inline enlarged timed Special Ability ([?]) & Cursed Bait ([¿]) words with
 *    live shrinking fuse bars right underneath the word
 *  - Tap SPACE at char 0 of any inline special word to swerve/dodge cleanly!
 *  - Exact 5-char Net WPM, Peak WPM, Accuracy %, Rolling 3-second WPM & Consistency %
 *  - Recovery override ("reboot" / "patch") and Hot Potato Bomb 2-word pass counter
 *  - PC + Android Gboard + iOS Safari hidden <input> + Sentinel Space + visualViewport
 */

(function () {
  const SENTINEL = " "; // Keeps hidden <input> non-empty so mobile Backspace always fires!
  const ROLLING_WINDOW_MS = 3000;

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

    // Inline timed special word fuse state
    let specialStartedAt = 0;
    let specialFuseDurationMs = 0;
    let activeSpecialSnapshot = null; // { id, kind, lane, fuseRatio, word }

    // Recovery & Hot Potato Bomb state
    let recoveryWord = null;     // "reboot" (Blue Shell) or "patch" (Flat Tire)
    let bombWordsRemaining = 0;  // 2 clean words to pass Hot Potato Bomb

    // Horizontal ribbon scroll state
    let scrollX = 0;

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

    let fuseInterval = null;
    let sampleInterval = null;
    let lastNetworkEmitAt = 0;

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
        return { label: "Coasting (0.5x)", mult: 0.5, percent: Math.min(100, (rollingWpm / tGod) * 100) };
      }
      if (rollingWpm >= tGod && currentStreak >= 20) {
        return { label: "Full Throttle (2.0x)", mult: 2.0, percent: 100 };
      }
      if (rollingWpm >= tSmooth && currentStreak >= 10) {
        return { label: "Turbo Drift (1.5x)", mult: 1.5, percent: Math.min(100, (rollingWpm / tGod) * 100) };
      }
      return { label: "Steady (1.0x)", mult: 1.0, percent: Math.min(100, (rollingWpm / tGod) * 100) };
    }

    function getStatusSpeedFactor() {
      if (currentStatus === "spinout") return 0.35;
      if (currentStatus === "flat_tire" || currentStatus === "shrunk") return 0.62;
      if (currentStatus === "boost") return 1.38;
      return 1.0;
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
      const netWpm = Math.round((correctCharsInWords / 5) / elapsedMinutes);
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
        track.appendChild(fill);
        wordEl.appendChild(track);
        wordEl._fuseFillEl = fill;
      }

      return wordEl;
    }

    function renderTokenStream() {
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
      scrollX = 0;
      wordsEl.style.transform = "translate3d(0, 0, 0)";
      updateCaretAndScroll();
    }

    function syncActiveWordDom(typed) {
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
          span.className = typed[i] === target[i] ? "letter correct" : "letter incorrect";
        } else {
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
        span.textContent = typed[target.length + i];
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
        inlineAlertBarEl.classList.remove("hidden", "is-powerup-alert");
        inlineAlertBarEl.classList.add("is-trap-alert");
        inlineAlertIconEl.innerHTML = icons.getIconSvg(
          recoveryWord === "patch" ? "curse_flat_tire" : "blue_shell",
          20
        );
        inlineAlertTextEl.textContent =
          recoveryWord === "patch" ? "Flat Tire! Type:" : "Blue Shell Spinout! Type:";
        inlineAlertKeycapEl.classList.remove("hidden");
        inlineAlertKeycapEl.innerHTML = renderKeycapWordSpans(recoveryWord, currentTyped);
        return;
      }

      // Priority 2: Holding Hot Potato Bomb
      if (bombWordsRemaining > 0) {
        inlineAlertBarEl.classList.remove("hidden", "is-powerup-alert");
        inlineAlertBarEl.classList.add("is-trap-alert");
        inlineAlertIconEl.innerHTML = icons.getIconSvg("curse_bomb", 20);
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
        inlineAlertBarEl.classList.remove("hidden");
        inlineAlertBarEl.classList.toggle("is-trap-alert", isBait);
        inlineAlertBarEl.classList.toggle("is-powerup-alert", !isBait);
        inlineAlertIconEl.innerHTML = icons.getIconSvg(
          isBait ? "mimic_box" : "mystery_box",
          20
        );
        inlineAlertTextEl.textContent = isBait
          ? "Easy Bait! Type to gamble — or tap SPACE to dodge"
          : "Power-Up! Finish fast to hit 1st — or SPACE to skip";
        inlineAlertKeycapEl.classList.add("hidden");
        return;
      }

      inlineAlertBarEl.classList.add("hidden");
    }

    function updateCaretAndScroll() {
      const wordEl = wordNodes[activeWordIndex];
      const token = tokensData[activeWordIndex];
      if (!wordEl || !token) return;

      const shownTypedLen = recoveryWord ? 0 : currentTyped.length;
      const allSpans = wordEl._letterSpans.concat(wordEl._extraSpans);
      let caretOffsetInsideWord = 0;

      if (shownTypedLen < allSpans.length) {
        caretOffsetInsideWord = allSpans[shownTypedLen].offsetLeft;
      } else if (allSpans.length > 0) {
        const lastSpan = allSpans[allSpans.length - 1];
        caretOffsetInsideWord = lastSpan.offsetLeft + lastSpan.offsetWidth;
      }

      const rawX = wordEl.offsetLeft + caretOffsetInsideWord;

      // Always keep the active word centered cleanly above the player's kart!
      const anchorX = Math.round(wordsWrapperEl.clientWidth * 0.34);
      scrollX = Math.max(0, rawX - anchorX);
      wordsEl.style.transform = `translate3d(${-scrollX}px, 0, 0)`;

      const isSpecial = token.kind !== "road";
      const caretH = isSpecial ? 38 : 28;
      const caretX = wordsEl.offsetLeft + rawX - scrollX;
      const caretY = Math.round((wordsWrapperEl.clientHeight - caretH) / 2);

      caretEl.style.height = `${caretH}px`;
      caretEl.style.transform = `translate3d(${caretX}px, ${caretY}px, 0)`;
    }

    function triggerWordShake(wordEl) {
      if (!wordEl) return;
      wordEl.classList.remove("shake");
      void wordEl.offsetWidth;
      wordEl.classList.add("shake");
    }

    // ==================== 3. INLINE SPECIAL WORD FUSE & ADVANCE ====================

    function armCurrentTokenIfSpecial() {
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];

      wordsWrapperEl.classList.remove("has-special-powerup", "has-special-bait");

      if (!active || !token || token.kind === "road") {
        specialStartedAt = 0;
        specialFuseDurationMs = 0;
        activeSpecialSnapshot = null;
        updateInlineAlertBar();
        return;
      }

      // Tight chaotic fuse (even tighter during Final-15s Rainbow Overdrive!)
      specialStartedAt = performance.now();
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
        wordEl._fuseFillEl.style.width = "100%";
        wordEl._fuseFillEl.classList.remove("urgent");
      }

      updateInlineAlertBar();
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
      specialStartedAt = 0;
      specialFuseDurationMs = 0;
      activeSpecialSnapshot = null;

      // Append fresh inline procedural tokens if a superhuman typist nears the end
      if (activeWordIndex >= tokensData.length - 30 && window.WordGenerator) {
        const more = window.WordGenerator.generateInlineWordStream(Date.now(), 90);
        const startIdx = tokensData.length;
        tokensData.push(...more);
        const frag = document.createDocumentFragment();
        for (let i = startIdx; i < tokensData.length; i++) {
          const node = buildWordNode(tokensData[i]);
          frag.appendChild(node);
          wordNodes.push(node);
        }
        wordsEl.appendChild(frag);
      }

      const nextNode = wordNodes[activeWordIndex];
      if (nextNode) nextNode.classList.add("is-active");

      armCurrentTokenIfSpecial();
      updateCaretAndScroll();
    }

    function tickSpecialFuse() {
      if (!active) return;
      const now = performance.now();
      const token = tokensData[activeWordIndex];
      const wordEl = wordNodes[activeWordIndex];

      if (token && token.kind !== "road" && !recoveryWord && specialStartedAt > 0) {
        const elapsed = now - specialStartedAt;
        const ratio = Math.max(0, 1 - elapsed / specialFuseDurationMs);

        activeSpecialSnapshot = {
          id: token.id,
          kind: token.kind,
          lane: token.lane || 0,
          fuseRatio: ratio,
          word: token.text
        };

        if (wordEl && wordEl._fuseFillEl) {
          wordEl._fuseFillEl.style.width = `${Math.round(ratio * 100)}%`;
          wordEl._fuseFillEl.classList.toggle("urgent", ratio < 0.35);
        }

        // Fuse expired before player completed or dodged the inline special word!
        if (ratio <= 0) {
          const missedToken = token;
          resetInputBuffer("");
          advanceToNextWord("is-missed");
          if (onSpecialMiss) onSpecialMiss(missedToken);
          emitProgress(true);
          return;
        }
      }

      emitProgress(false);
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
          advanceToNextWord("is-claimed");
          if (onSpecialClaim) onSpecialClaim(claimedToken);
          emitProgress(true);
          return;
        } else {
          // Submitted with a typo -> fizzle / miss cleanly
          currentStreak = 0;
          triggerWordShake(wordEl);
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
      }

      advanceToNextWord(null);
      emitProgress(true);
    }

    // ==================== 4. HIDDEN INPUT + SENTINEL SPACE (PC + MOBILE) ====================

    function resetInputBuffer(text = "") {
      inputEl.value = SENTINEL + text;
      const end = inputEl.value.length;
      try {
        inputEl.setSelectionRange(end, end);
      } catch (_err) {}
    }

    function focusInput() {
      inputEl.focus({ preventScroll: true });
      wordsWrapperEl.classList.add("focused");
      if (tapOverlayEl) tapOverlayEl.classList.add("hidden");
    }

    function handleInputEvent() {
      if (!active) {
        resetInputBuffer("");
        return;
      }

      const raw = inputEl.value;
      const now = performance.now();

      // Backspace at char 0 deleted the sentinel space -> restore cleanly
      if (raw.length === 0) {
        currentTyped = "";
        prevTypedLength = 0;
        syncActiveWordDom("");
        updateInlineAlertBar();
        updateCaretAndScroll();
        resetInputBuffer("");
        return;
      }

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
          armCurrentTokenIfSpecial();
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

      // --- MODE C: WORD SUBMISSION ON SPACEBAR ---
      if (normalized.includes(" ")) {
        const parts = normalized.split(" ");
        for (let i = 0; i < parts.length - 1; i++) {
          const piece = parts[i].trim();
          if (piece.length > 0) completeCurrentWord(piece);
        }
        const rem = parts[parts.length - 1];
        currentTyped = rem;
        prevTypedLength = rem.length;
        syncActiveWordDom(currentTyped);
        updateCaretAndScroll();
        resetInputBuffer(currentTyped);
        return;
      }

      if (!startTime && normalized.length > 0) startTime = now;

      const targetText = currentToken.text;
      if (normalized.length > prevTypedLength) {
        for (let k = prevTypedLength; k < normalized.length; k++) {
          totalKeystrokes++;
          charsInCurrentSecond++;
          const ok = targetText[k] !== undefined && normalized[k] === targetText[k];
          if (ok) {
            correctKeystrokes++;
            currentStreak++;
            recentCorrectTimes.push(now);
            if (onKeystrokeSound) onKeystrokeSound(true, currentStreak, currentStatus === "shrunk");
          } else {
            currentStreak = 0;
            triggerWordShake(wordNodes[activeWordIndex]);
            if (onKeystrokeSound) onKeystrokeSound(false, 0, currentStatus === "shrunk");
          }
        }
        lastKeyTime = now;
      }

      currentTyped = normalized;
      prevTypedLength = normalized.length;
      syncActiveWordDom(currentTyped);
      updateCaretAndScroll();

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
      if (!force && now - lastNetworkEmitAt < 120) return;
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
      if (active) updateCaretAndScroll();
    }

    inputEl.addEventListener("input", handleInputEvent);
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
      if (active) updateCaretAndScroll();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncMobileViewport);
      window.visualViewport.addEventListener("scroll", syncMobileViewport);
    }

    // ==================== 6. PUBLIC CONTROLLER API ====================

    function prepareMatch(seed) {
      stop();
      tokensData = window.WordGenerator.generateInlineWordStream(seed, 260);
      activeWordIndex = 0;
      currentTyped = "";
      prevTypedLength = 0;
      ignoreLeadingSpaceUntil = 0;
      specialStartedAt = 0;
      specialFuseDurationMs = 0;
      activeSpecialSnapshot = null;
      recoveryWord = null;
      bombWordsRemaining = 0;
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
      resetInputBuffer("");
      focusInput();
      armCurrentTokenIfSpecial();
      updateCaretAndScroll();

      fuseInterval = setInterval(tickSpecialFuse, 50);

      sampleInterval = setInterval(() => {
        if (!active || !startTime) return;
        perSecondRawSamples.push(Math.round((charsInCurrentSecond / 5) * 60));
        charsInCurrentSecond = 0;
      }, 1000);
    }

    function stop() {
      active = false;
      clearInterval(fuseInterval);
      clearInterval(sampleInterval);
      fuseInterval = null;
      sampleInterval = null;
      activeSpecialSnapshot = null;
      wordsWrapperEl.classList.remove("has-special-powerup", "has-special-bait");
      if (tapOverlayEl) tapOverlayEl.classList.add("hidden");
      if (inlineAlertBarEl) inlineAlertBarEl.classList.add("hidden");
    }

    function setOverdrive(enabled) {
      overdrive = Boolean(enabled);
    }

    function setStatus(status) {
      currentStatus = status || "normal";
      if (currentStatus === "normal") {
        recoveryWord = null;
        bombWordsRemaining = 0;
        wordNodes.forEach((el) => el.classList.remove("cursed-wobble"));
        updateInlineAlertBar();
      }
    }

    function triggerRecovery(word) {
      recoveryWord = word;
      currentTyped = "";
      prevTypedLength = 0;
      resetInputBuffer("");
      updateInlineAlertBar();
    }

    function triggerHotBomb() {
      bombWordsRemaining = 2;
      updateInlineAlertBar();
    }

    function applyReverseWobble(durationMs = 4200) {
      const targets = [wordNodes[activeWordIndex + 1], wordNodes[activeWordIndex + 2]].filter(Boolean);
      targets.forEach((el) => el.classList.add("cursed-wobble"));
      setTimeout(() => {
        wordNodes.forEach((el) => el.classList.remove("cursed-wobble"));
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
