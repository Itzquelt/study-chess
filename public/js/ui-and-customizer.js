// --- Toggle Edit Section Logic ---
document.getElementById("toggle-edit-btn").addEventListener("click", function () {
  const content = document.getElementById("quick-edit-section");
  content.classList.toggle("open");
  this.textContent = content.classList.contains("open") ? "Hide Manual Edit ▲" : "Edit Question Bank Manually ▼";
});

// --- AI Disclaimer Modal Logic ---
const disclaimerModal = document.getElementById("disclaimer-modal");
document.getElementById("open-disclaimer-btn").addEventListener("click", () => {
  disclaimerModal.classList.add("active");
});
document.getElementById("close-disclaimer-btn").addEventListener("click", () => {
  disclaimerModal.classList.remove("active");
});
disclaimerModal.addEventListener("click", (e) => {
  if (e.target === disclaimerModal) disclaimerModal.classList.remove("active");
});

function resolveOpponentAvatarSrc(opp) {
  if (!opp) return null;
  if (opp.avatarPath) return opp.avatarPath;
  if (opp.avatar) return `${AVATAR_FOLDER}/${encodeURIComponent(opp.avatar)}`;
  return null;
}

// --- Play Modal (Nested Difficulty -> Opponent Menu, Direct Launch for Single-Opponent Tiers) ---
function openPlayModal() {
  selectingForCoach = false;
  document.getElementById("modal-result-banner").style.display = "none";
  document.getElementById("modal-review-btn").style.display = "none";
  document.getElementById("modal-title").textContent = "Play vs. AI";
  document.getElementById("modal-subtitle").textContent = "Choose a difficulty tier to pick your challenger:";
  showMainModeMenu();
  document.getElementById("difficulty-modal").classList.add("active");
}

document.getElementById("close-play-modal-btn").addEventListener("click", () => {
  document.getElementById("difficulty-modal").classList.remove("active");
});

function showMainModeMenu() {
  document.getElementById("mode-view-main").style.display = "block";
  document.getElementById("mode-view-sub").style.display = "none";
}

function openTierMenu(tierKey) {
  const tier = TIERS[tierKey] || TIERS.intermediate;
  activeTierKey = tierKey;

  // Single-opponent tiers (Final Boss / Temeskin) skip the sub-menu & randomizer
  if (tier.opponents.length === 1) {
    startAiMatch(tierKey, tier.opponents[0]);
    return;
  }

  document.getElementById("mode-view-main").style.display = "none";
  document.getElementById("mode-view-sub").style.display = "block";
  document.getElementById("sub-tier-title").textContent = `${tier.label} Opponents`;
  document.getElementById("sub-tier-desc").textContent = tier.desc;
  document.getElementById("sub-random-desc").textContent = `Pick a random ${tier.label} challenger`;

  const randomBtn = document.getElementById("sub-randomize-btn");
  randomBtn.onclick = () => {
    const chosen = pickRandomOpponentFromTier(tierKey);
    startAiMatch(tierKey, chosen);
  };

  const listEl = document.getElementById("sub-char-list");
  listEl.innerHTML = "";

  tier.opponents.forEach((opp) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "char-card-btn";

    const av = document.createElement("div");
    av.className = "char-av";
    const avatarSrc = resolveOpponentAvatarSrc(opp);
    if (opp.emoji) {
      av.textContent = opp.emoji;
      av.style.fontSize = "24px";
    } else if (avatarSrc) {
      const img = document.createElement("img");
      img.src = avatarSrc;
      img.alt = opp.name;
      img.onerror = () => {
        if (opp.avatarPath && opp.avatar && !img.dataset.triedFallback) {
          img.dataset.triedFallback = "1";
          img.src = `${AVATAR_FOLDER}/${encodeURIComponent(opp.avatar)}`;
        } else {
          av.textContent = getInitials(opp.name);
        }
      };
      av.appendChild(img);
    } else {
      av.textContent = getInitials(opp.name);
    }

    const txt = document.createElement("div");
    txt.className = "diff-text";
    const badgeHtml = typeof renderTitleBadge === "function" ? renderTitleBadge(opp.title) : "";
    txt.innerHTML = `<span class="diff-title" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span>${escapeHtml(opp.name)}</span>${badgeHtml}</span><span class="diff-desc">${escapeHtml(opp.subtitle || "")}</span>`;

    const arr = document.createElement("span");
    arr.className = "diff-arrow";
    arr.textContent = "›";

    btn.append(av, txt, arr);
    btn.addEventListener("click", () => startAiMatch(tierKey, opp));
    listEl.appendChild(btn);
  });
}

document.getElementById("sub-back-btn").addEventListener("click", showMainModeMenu);

function getInitials(name) {
  return String(name || "VS")
    .split(/[\s(]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "VS";
}

function pickRandomOpponentFromTier(tierKey) {
  const tier = TIERS[tierKey] || TIERS.intermediate;
  const pool = tier.opponents;
  if (pool.length === 1) return pool[0];
  let chosen;
  do {
    chosen = pool[Math.floor(Math.random() * pool.length)];
  } while (chosen.name === lastOpponentName);
  lastOpponentName = chosen.name;
  return chosen;
}

function selectLocalPvp() {
  closeOnlineSocket(false);
  document.getElementById("difficulty-modal").classList.remove("active");
  document.getElementById("online-modal").classList.remove("active");
  document.getElementById("explorer-modal").classList.remove("active");
  openStudySetPicker({
    title: "Choose CSV Question Bank",
    subtitle: "Pick a CSV study set before starting Local 1v1:",
    onSelect: () => startPvpMatch()
  });
}

function getBoardOrientation() {
  const baseColor = gameMode === "pvp" ? "w" : playerColor;
  if (!boardFlipped) return baseColor;
  return baseColor === "w" ? "b" : "w";
}

function getActiveColor() {
  if (!game) return "w";
  return gameMode === "pvp" ? game.turn() : playerColor;
}

function updateStreakDisplay() {
  const streakEl = document.getElementById("streak");
  if (gameMode === "pvp") {
    streakEl.textContent = `W: ${pvpStreaks.w} 🔥 | B: ${pvpStreaks.b} 🔥`;
  } else {
    streakEl.textContent = `Streak: ${streak} 🔥`;
  }
}

// --- Post-Game Evaluation Bar Rendering ---
function updateEvalBar(cpWhite) {
  currentEvalCp = cpWhite;
  const bar = document.getElementById("eval-bar");
  const fillTop = document.getElementById("eval-fill-top");
  const fillBot = document.getElementById("eval-fill-bot");
  const lblTop = document.getElementById("eval-label-top");
  const lblBot = document.getElementById("eval-label-bot");
  if (!bar || !fillTop || !fillBot) return;

  bar.classList.toggle("visible", !!evalBarVisible);
  const btn = document.getElementById("eval-toggle-btn");
  if (btn) btn.textContent = `📊 Eval Bar: ${evalBarVisible ? "On" : "Off"}`;

  // Smooth sigmoid win-probability curve from White's centipawn advantage
  let whitePct;
  if (cpWhite >= 90000) whitePct = 100;
  else if (cpWhite <= -90000) whitePct = 0;
  else {
    const clamped = Math.max(-1500, Math.min(1500, cpWhite));
    whitePct = 50 + 50 * (2 / (1 + Math.exp(-0.0038 * clamped)) - 1);
  }

  const viewColor = getBoardOrientation();
  const whiteAtBottom = viewColor === "w";

  if (whiteAtBottom) {
    fillBot.style.background = "#f8fafc";
    fillTop.style.background = "#182036";
    fillBot.style.height = `${whitePct.toFixed(1)}%`;
    fillTop.style.height = `${(100 - whitePct).toFixed(1)}%`;
  } else {
    fillBot.style.background = "#182036";
    fillTop.style.background = "#f8fafc";
    fillTop.style.height = `${whitePct.toFixed(1)}%`;
    fillBot.style.height = `${(100 - whitePct).toFixed(1)}%`;
  }

  let scoreStr;
  if (Math.abs(cpWhite) >= 90000) {
    scoreStr = cpWhite > 0 ? "+M" : "-M";
  } else {
    const pawns = cpWhite / 100;
    scoreStr = (pawns > 0 ? "+" : "") + pawns.toFixed(1);
  }

  const whiteWinning = cpWhite >= 0;
  if ((whiteWinning && whiteAtBottom) || (!whiteWinning && !whiteAtBottom)) {
    lblBot.style.display = "block";
    lblBot.textContent = scoreStr;
    lblTop.style.display = "none";
  } else {
    lblTop.style.display = "block";
    lblTop.textContent = scoreStr;
    lblBot.style.display = "none";
  }
}

document.getElementById("eval-toggle-btn").addEventListener("click", () => {
  evalBarVisible = !evalBarVisible;
  updateEvalBar(currentEvalCp);
  setTimeout(() => renderArrows(), 40);
});

// --- Chess Clocks & Timed Gamemodes ---
const TIME_CONTROLS = [
  { key: "untimed", label: "Untimed (No Clock)", baseMs: 0, incMs: 0 },
  { key: "1+0", label: "1 min • Bullet (1+0)", baseMs: 60 * 1000, incMs: 0 },
  { key: "1+1", label: "1+1 • Bullet", baseMs: 60 * 1000, incMs: 1000 },
  { key: "2+1", label: "2+1 • Bullet", baseMs: 2 * 60 * 1000, incMs: 1000 },
  { key: "3+0", label: "3 min • Blitz (3+0)", baseMs: 3 * 60 * 1000, incMs: 0 },
  { key: "3+2", label: "3+2 • Blitz", baseMs: 3 * 60 * 1000, incMs: 2000 },
  { key: "5+0", label: "5 min • Blitz (5+0)", baseMs: 5 * 60 * 1000, incMs: 0 },
  { key: "5+3", label: "5+3 • Blitz", baseMs: 5 * 60 * 1000, incMs: 3000 },
  { key: "10+5", label: "10+5 • Rapid", baseMs: 10 * 60 * 1000, incMs: 5000 },
  { key: "15+5", label: "15+5 • Rapid", baseMs: 15 * 60 * 1000, incMs: 5000 }
];

let selectedTimeControlKey = "untimed";
let activeTimeControl = TIME_CONTROLS[0];
let clocks = { w: 0, b: 0 };
let clockInterval = null;
let lastClockTick = 0;

function getTimeControlByKey(key) {
  return TIME_CONTROLS.find((tc) => tc.key === key) || TIME_CONTROLS[0];
}

function setSelectedTimeControl(key) {
  selectedTimeControlKey = getTimeControlByKey(key).key;
  ["tc-select-ai", "tc-select-online", "tc-select-sp"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && el.value !== selectedTimeControlKey) el.value = selectedTimeControlKey;
  });
}

(function populateTimeControlDropdowns() {
  ["tc-select-ai", "tc-select-online", "tc-select-sp"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = TIME_CONTROLS.map(
      (tc) => `<option value="${tc.key}">${tc.label}</option>`
    ).join("");
    el.value = selectedTimeControlKey;
  });
})();

function formatClockMs(ms) {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (clamped < 10000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `0:${String(secs).padStart(2, "0")}.${tenths}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function stopMatchClock() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

function initMatchClock(tcKey = selectedTimeControlKey) {
  stopMatchClock();
  activeTimeControl = getTimeControlByKey(tcKey);
  clocks = { w: activeTimeControl.baseMs, b: activeTimeControl.baseMs };
  if (activeTimeControl.baseMs > 0) {
    startMatchClock();
  }
}

function applyClockIncrement(color) {
  if (!activeTimeControl || activeTimeControl.baseMs <= 0 || !activeTimeControl.incMs) return;
  clocks[color] += activeTimeControl.incMs;
  updateClockDisplays();
}

function startMatchClock() {
  stopMatchClock();
  if (!activeTimeControl || activeTimeControl.baseMs <= 0) return;
  lastClockTick = Date.now();
  clockInterval = setInterval(() => {
    if (!game || !gameStarted || game.game_over() || !["ai", "pvp", "coach", "online"].includes(gameMode)) {
      stopMatchClock();
      return;
    }
    const now = Date.now();
    const dt = now - lastClockTick;
    lastClockTick = now;

    const turn = game.turn();
    clocks[turn] = Math.max(0, clocks[turn] - dt);
    updateClockDisplays();

    if (clocks[turn] <= 0) {
      stopMatchClock();
      closePromotionModal();
      const winnerSide = turn === "w" ? "Black" : "White";
      if (gameMode === "online" && onlineSocket && onlineSocket.readyState === WebSocket.OPEN) {
        onlineSocket.send(JSON.stringify({ t: "timeout", loser: turn }));
      }
      SFX.end();
      document.getElementById("status").textContent = `Time out! ${winnerSide} wins on time!`;
      handleMatchFinished(`${winnerSide} wins on time!`, winnerSide);
    }
  }, 100);
}

function updateClockDisplays() {
  if (!activeTimeControl || activeTimeControl.baseMs <= 0) return;
  const isLive = game && gameStarted && !game.game_over() && ["ai", "pvp", "coach", "online"].includes(gameMode);
  const turn = game ? game.turn() : "w";

  ["w", "b"].forEach((c) => {
    const el = document.querySelector(`.pclock[data-clock-color="${c}"]`);
    if (!el) return;
    el.textContent = formatClockMs(clocks[c]);
    el.classList.toggle("active-clock", !!(isLive && turn === c));
    el.classList.toggle("low-time", clocks[c] > 0 && clocks[c] <= 15000);
  });
}

// --- Player Bars ---
function updatePlayerBars(aiThinking = false) {
  const viewColor = getBoardOrientation();
  const topColor = viewColor === "w" ? "b" : "w";
  const botColor = viewColor;
  const turnColor = game ? game.turn() : "w";
  const isOver = !game || !gameStarted || game.game_over();

  function describeSide(c) {
    if (gameMode === "explorer") {
      if (c === playerColor) {
        return {
          name: "You (Student)",
          title: "Opening Explorer Repertoire",
          pill: "Explorer",
          tierKey: "intermediate",
          avatarSrc: null,
          emoji: "📖"
        };
      }
      return {
        name: "Theory Coach",
        title: "Mainline Opening Replies",
        pill: "Coach",
        tierKey: "legend",
        avatarSrc: null,
        emoji: "🎓"
      };
    }
    if (gameMode === "pvp") {
      const selfElo = c === "w" && typeof getSelfEloBreakdown === "function" ? getSelfEloBreakdown() : null;
      return {
        name: c === "w" ? "Player 1" : "Player 2",
        title: "Local 1v1 • Same Board",
        hasEloBreakdown: Boolean(selfElo),
        eloBreakdown: selfElo,
        pill: selfElo ? `${selfElo.combinedElo} Elo` : "",
        tierKey: "",
        avatarSrc: null,
        emoji: c === "w" ? "⚪" : "⚫"
      };
    }
    if (gameMode === "online") {
      if (c === playerColor) {
        const acc = typeof currentAccount !== "undefined" ? currentAccount : null;
        const displayName = (acc && acc.username) || onlineUsername || "You";
        const equippedTitle = (acc && acc.selectedTitle && CHESS_TITLES[acc.selectedTitle]) ? acc.selectedTitle : null;
        const selfElo = typeof getSelfEloBreakdown === "function"
          ? getSelfEloBreakdown()
          : { label: `${displayName} • Elo`, onlineElo: 400, botsElo: 400, combinedElo: 400 };
        return {
          name: displayName,
          title: (acc && acc.bio) ? acc.bio : `Online 1v1 • Room ${onlineRoomCode}`,
          titleBadge: equippedTitle,
          hasEloBreakdown: true,
          eloBreakdown: selfElo,
          pill: `${selfElo.combinedElo} Elo`,
          tierKey: "",
          avatarSrc: acc && acc.avatar ? acc.avatar : null,
          emoji: acc ? getInitials(acc.username) : (onlineUsername ? getInitials(onlineUsername) : "👤"),
          isMonogram: !!(acc ? !acc.avatar : onlineUsername)
        };
      }
      const oppBreakdown = typeof getOpponentEloBreakdown === "function"
        ? getOpponentEloBreakdown(currentOpponent, "online")
        : {
            label: `${(currentOpponent && currentOpponent.name) || "Opponent"} • Elo`,
            onlineElo: parseOpponentOnlineElo(currentOpponent && currentOpponent.elo),
            botsElo: parseOpponentOnlineElo(currentOpponent && currentOpponent.elo),
            combinedElo: parseOpponentOnlineElo(currentOpponent && currentOpponent.elo)
          };
      const oppTitleBadge = parseOpponentTitleCode(currentOpponent && currentOpponent.title);
      return {
        name: currentOpponent ? currentOpponent.name : "Opponent",
        title: (currentOpponent && currentOpponent.subtitle) ? currentOpponent.subtitle : `Online 1v1 • Room ${onlineRoomCode}`,
        titleBadge: oppTitleBadge,
        hasEloBreakdown: true,
        eloBreakdown: oppBreakdown,
        pill: `${oppBreakdown.combinedElo} Elo`,
        tierKey: "",
        avatarSrc: null,
        emoji: currentOpponent ? getInitials(currentOpponent.name) : "🌐",
        isMonogram: !!currentOpponent
      };
    }
    if (c === playerColor) {
      const acc = typeof currentAccount !== "undefined" ? currentAccount : null;
      const equippedTitle = (acc && acc.selectedTitle && CHESS_TITLES[acc.selectedTitle]) ? acc.selectedTitle : null;
      const selfElo = typeof getSelfEloBreakdown === "function"
        ? getSelfEloBreakdown()
        : { label: "Guest • Elo", onlineElo: 400, botsElo: 400, combinedElo: 400 };
      return {
        name: acc ? acc.username : "You",
        title: (acc && acc.bio) ? acc.bio : "Student Challenger",
        titleBadge: equippedTitle,
        hasEloBreakdown: true,
        eloBreakdown: selfElo,
        pill: `${selfElo.combinedElo} Elo`,
        tierKey: "",
        avatarSrc: acc && acc.avatar ? acc.avatar : null,
        emoji: acc ? getInitials(acc.username) : "👤",
        isMonogram: !!(acc && !acc.avatar)
      };
    }
    const tierLabel = (TIERS[activeTierKey] && TIERS[activeTierKey].label) || "AI";
    const botBreakdown = currentOpponent && typeof getOpponentEloBreakdown === "function"
      ? getOpponentEloBreakdown(currentOpponent, "bots")
      : null;
    return {
      name: currentOpponent ? currentOpponent.name : "Opponent",
      title: currentOpponent ? (currentOpponent.subtitle || "") : "",
      titleBadge: currentOpponent ? parseOpponentTitleCode(currentOpponent.title) : null,
      pill: tierLabel,
      eloPill: botBreakdown ? `${botBreakdown.combinedLabel} Elo` : "",
      hasEloBreakdown: Boolean(botBreakdown),
      eloBreakdown: botBreakdown,
      tierKey: activeTierKey,
      avatarSrc: resolveOpponentAvatarSrc(currentOpponent),
      emoji: (currentOpponent && currentOpponent.emoji) || "🤖"
    };
  }

  function paintBar(el, c) {
    const info = describeSide(c);
    const isTurn = !isOver && turnColor === c;
    const isAiThinking = aiThinking && gameMode === "ai" && c !== playerColor;
    el.className = `pbar ${el.id === "pTop" ? "top" : "bottom"}${isTurn ? " turn" : ""}`;

    el.innerHTML = "";
    const av = document.createElement("div");
    av.className = `av ${c === "w" ? "wa" : "ba"}`;
    if (info.avatarSrc) {
      const img = document.createElement("img");
      img.src = info.avatarSrc;
      img.alt = info.name;
      img.onerror = () => {
        if (currentOpponent && currentOpponent.avatarPath && currentOpponent.avatar && !img.dataset.triedFallback) {
          img.dataset.triedFallback = "1";
          img.src = `${AVATAR_FOLDER}/${encodeURIComponent(currentOpponent.avatar)}`;
        } else {
          av.textContent = getInitials(info.name);
        }
      };
      av.appendChild(img);
    } else {
      av.textContent = info.emoji;
      if (info.isMonogram) {
        av.style.background = "linear-gradient(135deg, #4f46e5, #0284c7)";
        av.style.color = "#ffffff";
        av.style.borderColor = "rgba(56, 189, 248, 0.55)";
        av.style.fontSize = "15px";
        av.style.fontWeight = "900";
      }
    }

    const meta = document.createElement("div");
    meta.className = "pmeta";
    const row = document.createElement("div");
    row.className = "pname-row";
    const nm = document.createElement("span");
    nm.className = "pname";
    nm.textContent = info.name;
    row.appendChild(nm);

    if (info.titleBadge && typeof createTitleBadgeElement === "function") {
      const tBadge = createTitleBadgeElement(info.titleBadge);
      if (tBadge) row.appendChild(tBadge);
    }

    if (info.pill) {
      const pill = document.createElement("span");
      const extraCls = info.tierKey === "boss" ? " boss" : info.tierKey === "legend" ? " legend" : "";
      const isPillInteractive = Boolean(info.hasEloBreakdown && !info.eloPill);
      pill.className = "tier-pill" + extraCls + (isPillInteractive ? " elo-pill-interactive" : "");
      pill.textContent = info.pill;
      if (isPillInteractive && typeof attachEloPopoverTrigger === "function") {
        attachEloPopoverTrigger(pill, el.id, info.eloBreakdown);
      }
      row.appendChild(pill);
    }

    if (info.eloPill) {
      const eloBadge = document.createElement("span");
      eloBadge.className = "tier-pill elo-pill-interactive";
      eloBadge.textContent = info.eloPill;
      if (info.hasEloBreakdown && typeof attachEloPopoverTrigger === "function") {
        attachEloPopoverTrigger(eloBadge, el.id, info.eloBreakdown);
      }
      row.appendChild(eloBadge);
    }

    const sub = document.createElement("span");
    sub.className = "ptitle";
    sub.textContent = info.title;
    meta.append(row, sub);

    const think = document.createElement("span");
    think.className = "think";
    if (isAiThinking) think.innerHTML = "thinking<i>.</i><i>.</i><i>.</i>";

    const sideTag = document.createElement("span");
    sideTag.className = "side-tag";
    sideTag.textContent = c === "w" ? "White" : "Black";

    if (activeTimeControl && activeTimeControl.baseMs > 0 && !["explorer", "review"].includes(gameMode)) {
      const clockEl = document.createElement("span");
      clockEl.className = `pclock${!isOver && turnColor === c ? " active-clock" : ""}${clocks[c] > 0 && clocks[c] <= 15000 ? " low-time" : ""}`;
      clockEl.dataset.clockColor = c;
      clockEl.textContent = formatClockMs(clocks[c]);
      el.append(av, meta, think, clockEl, sideTag);
    } else {
      el.append(av, meta, think, sideTag);
    }
  }

  paintBar(document.getElementById("pTop"), topColor);
  paintBar(document.getElementById("pBot"), botColor);
  const activeBarPopover = (typeof eloPopoverPinnedKey !== "undefined" && eloPopoverPinnedKey) ||
    (typeof eloPopoverHoverKey !== "undefined" && eloPopoverHoverKey);
  if ((activeBarPopover === "pTop" || activeBarPopover === "pBot") && typeof renderEloBreakdownPopover === "function") {
    renderEloBreakdownPopover(activeBarPopover);
  }
}

function setBankLocked(locked) {
  document.getElementById("bank-panel").classList.toggle("bank-locked", locked);
}

// --- SVG Piece Paths ---
const PIECE_PATHS = {
  p: '<path d="M16 27c0 3.5-2.5 5.5-4.5 7h22c-2-1.5-4.5-3.5-4.5-7z"/><path d="M22.5 9c-2.8 0-5 2.2-5 5 0 1.7.8 3.2 2.1 4.1-3 1.4-5.1 4.4-5.1 8.4h16c0-4-2.1-7-5.1-8.4 1.3-.9 2.1-2.4 2.1-4.1 0-2.8-2.2-5-5-5z"/><rect x="13.5" y="25.5" width="18" height="3" rx="1.5"/><rect x="10.5" y="34" width="24" height="4.5" rx="2.2"/><path class="l" d="M17.5 31h10"/>',
  r: '<path d="M13.5 34l1.5-4.5h15l1.5 4.5z"/><path d="M15.5 29.5v-10h14v10z"/><path d="M12.5 19.5l1-2h18l1 2z"/><path d="M12.5 17V9.5h5v3H20v-3h5v3h2.5v-3h5V17z"/><rect x="10.5" y="34" width="24" height="4.5" rx="2.2"/><path class="l" d="M16 23h13M16 26.5h13"/>',
  n: '<path d="M12 38c.5-5 3-8.5 6.5-11l-7.5-.5c-2.5-.5-3-3.5-2-5.5l6.5-9 2.5-6.5 3.5 2.5 2-3c8 1 14 8 14 17.5 0 6-1 11-3.5 15.5z"/><rect x="10.5" y="36" width="24" height="3.5" rx="1.7"/><circle class="e" cx="17" cy="13.5" r="1.4"/><circle class="e" cx="10.8" cy="22" r=".9"/><path class="l" d="M27 9.5c5 2.5 8 8 7.5 15M24 8c3 .5 5 2 6.5 4.5M11 26.5l5.5-.5"/>',
  b: '<path d="M15.5 34c.5-3 2-4.5 3.5-6h7c1.5 1.5 3 3 3.5 6z"/><rect x="15.5" y="25.5" width="14" height="3" rx="1.5"/><path d="M22.5 8.5c-4.5 3-7 7.5-6 12 .6 2.5 2.5 4 3.5 4.5h5c1-.5 2.9-2 3.5-4.5 1-4.5-1.5-9-6-12z"/><circle cx="22.5" cy="7" r="2.5"/><rect x="10.5" y="34" width="24" height="4.5" rx="2.2"/><path class="l" d="M22.5 11.5v6M19.5 14.5h6"/>',
  q: '<path d="M11.5 37c0-4 2-5.5 3-7.5L9 14.5 14 24l1.5-12.5 4 12L22.5 10l3 13.5 4-12L31 24l5-9.5-5.5 15c1 2 3 3.5 3 7.5-6.5 2-15 2-21.5 0z"/><circle cx="9" cy="13.5" r="2.1"/><circle cx="15.5" cy="10.5" r="2.1"/><circle cx="22.5" cy="8.5" r="2.1"/><circle cx="29.5" cy="10.5" r="2.1"/><circle cx="36" cy="13.5" r="2.1"/><rect x="10.5" y="34.5" width="24" height="4.5" rx="2.2"/><path class="l" d="M14.5 29.5c5 2 11 2 16 0"/>',
  k: '<path d="M12 36V30C5 26 6 18 11 16.5c5-1.5 10 1.5 11.5 6.5 1.5-5 6.5-8 11.5-6.5C39 18 40 26 33 30v6c-6 3-15 3-21 0z"/><path d="M22.5 11c-2.6 0-3.4 2.6-3 4.6.4 2 3 7.4 3 7.4s2.6-5.4 3-7.4c.4-2-.4-4.6-3-4.6z"/><path d="M21.5 3h2v2.5H26v2h-2.5V10h-2V7.5H19v-2h2.5z"/><rect x="10.5" y="35.5" width="24" height="3.5" rx="1.7"/><path class="l" d="M12 30c6 3 15 3 21 0"/>'
};

const PIECE_SHAPES = {
  staunton: { name: "Staunton Classic", paths: PIECE_PATHS },
  neo: {
    name: "Neo Geometric",
    paths: {
      p: '<circle cx="22.5" cy="13" r="5.5"/><polygon points="22.5,20 32,37 13,37"/>',
      r: '<path d="M13 10h5v4h3v-4h3v4h3v-4h5v27H13z"/><path class="l" d="M18 37v-9a4.5 4.5 0 0 1 9 0v9"/>',
      n: '<polygon points="14,37 16,15 26,8 34,15 26,21 31,37"/><circle class="e" cx="24" cy="13.5" r="1.5"/>',
      b: '<polygon points="22.5,7 31,21 26,37 19,37 14,21"/><circle cx="22.5" cy="5.5" r="2"/><path class="l" d="M18 22l9-5"/>',
      q: '<polygon points="10,14 16,24 22.5,9 29,24 35,14 31,37 14,37"/><circle cx="22.5" cy="6.5" r="2.2"/><path class="l" d="M15 31h15"/>',
      k: '<polygon points="13,17 22.5,11 32,17 30,37 15,37"/><path d="M21.5 3h2v7h-2zM19 5.5h7v2h-7z"/><path class="l" d="M16 24l6.5-4 6.5 4"/>'
    }
  },
  pixel: {
    name: "Pixel 8-Bit",
    paths: {
      p: '<rect x="19" y="12" width="7" height="7"/><rect x="17" y="19" width="11" height="4"/><rect x="18" y="23" width="9" height="8"/><rect x="14" y="31" width="17" height="3"/><rect x="12" y="34" width="21" height="4"/>',
      r: '<path d="M12 9h4v4h4.5V9h4v4H29V9h4v8h-3v14h3v3h2v4H10v-4h2v-3h3V17h-3z"/><rect class="e" x="21" y="20" width="3" height="5"/>',
      n: '<path d="M17 8h10v3h4v6h-4v3h-4v4h7v7h2v3h2v4H11v-4h2v-3h3v-9h-4v-6h3v-3h2z"/><rect class="e" x="17" y="13" width="2.5" height="2.5"/>',
      b: '<path d="M20.5 6h4v3h3v4h2v8h-2v10h3v3h2v4H12v-4h2v-3h3V21h-2v-8h2V9h3.5z"/><path class="l" d="M22.5 12v7M19.5 15.5h6"/>',
      q: '<path d="M10 11h3v5h3v-3h3v3h2v-6h3v6h2v-3h3v3h3v-5h3v9h-2v11h2v3h2v4H9v-4h2v-3h2V20h-3z"/><path class="l" d="M15 26h15"/>',
      k: '<path d="M21 3h3v3h3v3h-3v3h5v3h3v16h2v3h2v4H9v-4h2v-3h2V15h3v-3h5V9h-3V6h3z"/><path class="l" d="M15 21h15M15 27h15"/>'
    }
  },
  crown: {
    name: "Royal Crown",
    paths: {
      p: '<circle cx="22.5" cy="11" r="4.5"/><path d="M15 18h15l-2 15H17z"/><path class="l" d="M22.5 19v12M18 24h9"/><path d="M12 33h21l1.5 5h-24z"/>',
      r: '<path d="M11 9h5v5h13V9h5v9l-3 3v12h3v5H11v-5h3V21l-3-3z"/><path class="l" d="M19 33v-8a3.5 3.5 0 0 1 7 0v8"/>',
      n: '<path d="M13 33c1-8 4-13 8-16l-8-2c-1-4 3-8 9-10l4 3 3-3c6 4 8 12 6 28z"/><path class="l" d="M25 10c4 3 6 9 5 17"/><circle class="e" cx="19" cy="12" r="1.5"/><path d="M11 33h23l1.5 5h-26z"/>',
      b: '<path d="M22.5 6c-6 5-8 13-5 21h10c3-8 1-16-5-21z"/><circle cx="22.5" cy="4.5" r="2.2"/><circle class="e" cx="22.5" cy="17" r="2.2"/><path d="M13 27h19l-1 6H14z"/><path d="M11 33h23l1.5 5h-26z"/>',
      q: '<path d="M9 12l5 12 4-14 4.5 14L27 10l4 14 5-12-4 21H13z"/><circle cx="9" cy="10.5" r="2"/><circle cx="18" cy="8.5" r="2"/><circle cx="27" cy="8.5" r="2"/><circle cx="36" cy="10.5" r="2"/><circle class="e" cx="22.5" cy="27" r="2"/><path d="M10.5 33h24l1.5 5h-27z"/>',
      k: '<path d="M11 17c3-5 8-6 11.5-2 3.5-4 8.5-3 11.5 2l-3 16H14z"/><path d="M21 3h3v3h3v3h-3v3h-3V9h-3V6h3z"/><path class="l" d="M14 27h17"/><path d="M10.5 33h24l1.5 5h-27z"/>'
    }
  },
  cyber: {
    name: "Cyber Sci-Fi",
    paths: {
      p: '<polygon points="22.5,9 29,16 25,22 28,33 17,33 20,22 16,16"/><circle class="e" cx="22.5" cy="16" r="2"/><polygon points="13,34 32,34 34,38 11,38"/>',
      r: '<polygon points="12,9 17,9 18,13 27,13 28,9 33,9 31,34 14,34"/><path class="l" d="M16 19h13M16 25h13"/><polygon points="11,34 34,34 36,38 9,38"/>',
      n: '<polygon points="13,34 15,15 25,6 34,12 27,20 32,34"/><polygon class="e" points="18,14 26,11.5 24,15.5 18,15.5"/><polygon points="11,34 34,34 36,38 9,38"/>',
      b: '<polygon points="22.5,5 30,17 22.5,29 15,17"/><polygon class="e" points="22.5,12 25.5,17 22.5,22 19.5,17"/><polygon points="14,31 31,31 34,38 11,38"/>',
      q: '<polygon points="8,11 16,21 22.5,7 29,21 37,11 31,34 14,34"/><circle class="e" cx="22.5" cy="18" r="2.3"/><path class="l" d="M15 27h15"/><polygon points="10,34 35,34 37,38 8,38"/>',
      k: '<polygon points="11,16 22.5,10 34,16 30,34 15,34"/><polygon points="22.5,2 25.5,6.5 22.5,11 19.5,6.5"/><path class="l" d="M16 21h13M16 27h13"/><polygon points="10,34 35,34 37,38 8,38"/>'
    }
  },
  monolith: {
    name: "Rune Monolith",
    paths: {
      p: '<polygon points="19,14 26,14 29,34 16,34"/><circle class="e" cx="22.5" cy="22" r="2.2"/><polygon points="14,34 31,34 33,38 12,38"/>',
      r: '<path d="M13 9h7v6h5V9h7v25H13z"/><path class="l" d="M17 19v11M28 19v11"/><polygon points="11,34 34,34 36,38 9,38"/>',
      n: '<polygon points="15,34 15,14 27,7 32,16 26,22 29,34"/><path class="l" d="M20 15l5 5M19 23l5 5"/><polygon points="12,34 33,34 35,38 10,38"/>',
      b: '<polygon points="22.5,6 28,15 27,34 18,34 17,15"/><circle class="e" cx="22.5" cy="16" r="2"/><path class="l" d="M22.5 20v10"/><polygon points="12,34 33,34 35,38 10,38"/>',
      q: '<polygon points="12,11 18,15 22.5,7 27,15 33,11 30,34 15,34"/><path class="l" d="M18 19l9 10M27 19l-9 10"/><polygon points="11,34 34,34 36,38 9,38"/>',
      k: '<polygon points="14,12 22.5,5 31,12 30,34 15,34"/><path class="l" d="M22.5 11v18M18 17h9M18 23h9"/><polygon points="11,34 34,34 36,38 9,38"/>'
    }
  },
  chibi: {
    name: "Chibi Cute",
    paths: {
      p: '<path d="M15 34c0-6 3.5-10 7.5-10s7.5 4 7.5 10z"/><circle cx="22.5" cy="15.5" r="7"/><path class="l" d="M18.5 16h8"/><rect x="13" y="34" width="19" height="4.5" rx="2.2"/>',
      r: '<rect x="13" y="13" width="19" height="21" rx="4"/><path d="M11 8h5v4h4.5V8h4v4H29V8h5v6H11z"/><path class="e" d="M20 34v-6a2.5 2.5 0 0 1 5 0v6z"/><rect x="11" y="34" width="23" height="4.5" rx="2.2"/>',
      n: '<path d="M14 34c0-9 4-15 8-18l-7-1c-2-3 1-8 7-9l3 3 3-3c5 3 6 12 4 28z"/><circle class="e" cx="18.5" cy="13.5" r="1.8"/><path class="l" d="M26 11c2 3 3 8 2 14"/><rect x="11" y="34" width="23" height="4.5" rx="2.2"/>',
      b: '<path d="M22.5 8c-6.5 4-9 13-7 26h14c2-13-.5-22-7-26z"/><circle cx="22.5" cy="6" r="3"/><path class="l" d="M22.5 15v7M19 18.5h7"/><rect x="12" y="34" width="21" height="4.5" rx="2.2"/>',
      q: '<path d="M13 34l2-17 7.5 5 7.5-5 2 17z"/><path d="M11 11l5 7 6.5-10L29 18l5-7-2 9H13z"/><circle cx="22.5" cy="6.5" r="2.3"/><rect x="11" y="34" width="23" height="4.5" rx="2.2"/>',
      k: '<path d="M12 34c-2-9 2-17 10.5-17S35 25 33 34z"/><rect x="21" y="4" width="3" height="8" rx="1"/><rect x="18.5" y="6.5" width="8" height="3" rx="1"/><path class="l" d="M15 24h15"/><rect x="11" y="34" width="23" height="4.5" rx="2.2"/>'
    }
  },
  gothic: {
    name: "Gothic Spire",
    paths: {
      p: '<path d="M22.5 9C18 15 17 23 17 34h11c0-11-1-19-5.5-25z"/><path class="l" d="M22.5 16v12"/><path d="M12 34h21l2 4.5H10z"/>',
      r: '<path d="M13 11l3-5 3 5h7l3-5 3 5v23H13z"/><path class="l" d="M18 17v12M27 17v12"/><path d="M10.5 34h24l2 4.5h-28z"/>',
      n: '<path d="M14 34l2-21 11-8 5 9-6 7 6 13z"/><circle class="e" cx="21" cy="12" r="1.5"/><path class="l" d="M18 21l7 4"/><path d="M10.5 34h24l2 4.5h-28z"/>',
      b: '<path d="M22.5 5C16 14 15 22 17 34h11c2-12 1-20-5.5-29z"/><circle class="e" cx="22.5" cy="19" r="2.6"/><path d="M10.5 34h24l2 4.5h-28z"/>',
      q: '<path d="M9 11l6 11 4-13 3.5 11L26 9l4 13 6-11-4 23H13z"/><path class="l" d="M15 27h15"/><path d="M10 34h25l2 4.5H8z"/>',
      k: '<path d="M12 16l10.5-9L33 16l-3 18H15z"/><path d="M21.5 2h2v6h-2zM19 4h7v2h-7z"/><path class="l" d="M17 20h11M22.5 14v15"/><path d="M10 34h25l2 4.5H8z"/>'
    }
  },
  shogi: {
    name: "Shogi Koma",
    paths: {
      p: '<polygon points="22.5,12 30,17 32,36 13,36 15,17"/><path class="l" d="M22.5 18v12"/>',
      r: '<polygon points="22.5,7 33,14 35,37 10,37 12,14"/><path class="l" d="M16 18h13M22.5 14v17M17 25h11"/>',
      n: '<polygon points="22.5,9 32,15 34,36 11,36 13,15"/><path class="l" d="M18 18h9M17 24h11M19 24l-2 6M26 24l2 6"/>',
      b: '<polygon points="22.5,8 32,15 34,37 11,37 13,15"/><path class="l" d="M17 17l11 13M28 17l-11 13"/>',
      q: '<polygon points="22.5,6 34,13 36,38 9,38 11,13"/><path class="l" d="M22.5 12l-6 5M22.5 12l6 5M17 21h11M22.5 17v14M16 31h13"/>',
      k: '<polygon points="22.5,5 35,13 37,38 8,38 10,13"/><path class="l" d="M16 17h13M17 23h11M15 29h15M22.5 17v12"/><circle class="e" cx="26.5" cy="26.5" r="1.6"/>'
    }
  },
  orb: {
    name: "Celestial Cosmos",
    paths: {
      p: '<path d="M25 11a8 8 0 1 0 5 14 6.5 6.5 0 1 1-5-14z"/><rect x="15" y="32" width="15" height="5" rx="2.5"/>',
      r: '<circle cx="22.5" cy="19" r="7.5"/><ellipse class="l" cx="22.5" cy="19" rx="13" ry="3.5" transform="rotate(-18 22.5 19)"/><rect x="13" y="32" width="19" height="5" rx="2.5"/>',
      n: '<circle cx="18" cy="16" r="6.5"/><path d="M22 11l12 4-8 5 7 5-13-2z"/><rect x="13" y="32" width="19" height="5" rx="2.5"/>',
      b: '<path d="M22.5 6l3.2 9.8L35.5 19l-9.8 3.2L22.5 32l-3.2-9.8L9.5 19l9.8-3.2z"/><circle class="e" cx="22.5" cy="19" r="2.2"/><rect x="13" y="32" width="19" height="5" rx="2.5"/>',
      q: '<circle cx="22.5" cy="20" r="8.5"/><circle cx="12" cy="12" r="2.2"/><circle cx="22.5" cy="8" r="2.6"/><circle cx="33" cy="12" r="2.2"/><circle class="e" cx="22.5" cy="20" r="3"/><rect x="12" y="32" width="21" height="5" rx="2.5"/>',
      k: '<circle cx="22.5" cy="20" r="9"/><path d="M21.5 4h2v6h-2zM19 6h7v2h-7z"/><circle class="e" cx="22.5" cy="20" r="4"/><rect x="12" y="32" width="21" height="5" rx="2.5"/>'
    }
  }
};

const PIECE_COLOR_PRESETS = [
  { name: "Classic Ivory & Slate", wp1: "#ffffff", wp2: "#d8d8de", wps: "#1a1a20", bp1: "#454c68", bp2: "#1f2433", bps: "#0b0c10", bpd: "#d6d9e6", sw: 1.6 },
  { name: "Warm Oak & Walnut", wp1: "#f4e3bd", wp2: "#cfa968", wps: "#5a3d1a", bp1: "#7a4b25", bp2: "#3a2110", bps: "#1d1109", bpd: "#e0c496", sw: 1.6 },
  { name: "Glacial Ice & Abyss", wp1: "#f2faff", wp2: "#9ccdf2", wps: "#2d5f8a", bp1: "#5b6577", bp2: "#151b28", bps: "#0b1220", bpd: "#9fd0ff", sw: 1.6 },
  { name: "Cyber Cyan & Neon Pink", wp1: "#a5f3fc", wp2: "#06b6d4", wps: "#083344", bp1: "#f472b6", bp2: "#9d174d", bps: "#500724", bpd: "#fbcfe8", sw: 1.8 },
  { name: "Solar Gold & Obsidian", wp1: "#fef08a", wp2: "#eab308", wps: "#713f12", bp1: "#27272a", bp2: "#09090b", bps: "#fbbf24", bpd: "#fde047", sw: 1.8 },
  { name: "Emerald & Midnight", wp1: "#a7f3d0", wp2: "#10b981", wps: "#064e3b", bp1: "#1e293b", bp2: "#0f172a", bps: "#34d399", bpd: "#6ee7b7", sw: 1.7 },
  { name: "Ruby Rose & Charcoal", wp1: "#fecdd3", wp2: "#f43f5e", wps: "#881337", bp1: "#3f3f46", bp2: "#18181b", bps: "#fda4af", bpd: "#ffe4e6", sw: 1.7 },
  { name: "Lavender & Royal Plum", wp1: "#f3e8ff", wp2: "#c084fc", wps: "#581c87", bp1: "#4c1d95", bp2: "#2e1065", bps: "#e9d5ff", bpd: "#d8b4fe", sw: 1.6 },
  { name: "Sakura & Crimson", wp1: "#fff1f2", wp2: "#fbcfe8", wps: "#9f1239", bp1: "#9f1239", bp2: "#4c0519", bps: "#fecdd3", bpd: "#fda4af", sw: 1.6 },
  { name: "Arctic Mint & Forest", wp1: "#ecfdf5", wp2: "#6ee7b7", wps: "#065f46", bp1: "#14532d", bp2: "#052e16", bps: "#86efac", bpd: "#bbf7d0", sw: 1.6 },
  { name: "Silver & Gunmetal", wp1: "#f8fafc", wp2: "#94a3b8", wps: "#1e293b", bp1: "#475569", bp2: "#0f172a", bps: "#cbd5e1", bpd: "#e2e8f0", sw: 1.7 },
  { name: "Sunset Coral & Navy", wp1: "#fed7aa", wp2: "#fb923c", wps: "#7c2d12", bp1: "#1e3a8a", bp2: "#172554", bps: "#93c5fd", bpd: "#bfdbfe", sw: 1.6 },
  { name: "Toxic Lime & Void", wp1: "#ecfccb", wp2: "#84cc16", wps: "#365314", bp1: "#18181b", bp2: "#09090b", bps: "#a3e635", bpd: "#bef264", sw: 1.9 },
  { name: "Pearl & Copper Bronze", wp1: "#ffffff", wp2: "#f5f5f4", wps: "#57534e", bp1: "#b45309", bp2: "#78350f", bps: "#451a03", bpd: "#fde68a", sw: 1.6 },
  { name: "Electric Blue & Violet", wp1: "#dbeafe", wp2: "#3b82f6", wps: "#1e3a8a", bp1: "#7e22ce", bp2: "#3b0764", bps: "#d8b4fe", bpd: "#f3e8ff", sw: 1.7 },
  { name: "High-Contrast Tournament", wp1: "#ffffff", wp2: "#f1f5f9", wps: "#000000", bp1: "#111827", bp2: "#030712", bps: "#000000", bpd: "#ffffff", sw: 2.0 }
];

const CUSTOM_BOARD_KEY = "stellarr_board_custom_v1";
const DEFAULT_BOARD_CUSTOM = {
  boardPresetIdx: 0,
  light: "#dfe6f6",
  dark: "#54699e",
  cl: "#54699e",
  cd: "#dfe6f6",
  frame: "#090d1a",
  border: "#222f54",
  lastMove: "#facc15",
  selected: "#38bdf8",
  showCoords: true,
  pieceShape: "staunton",
  piecePresetIdx: 0,
  wp1: "#ffffff",
  wp2: "#d8d8de",
  wps: "#1a1a20",
  bp1: "#454c68",
  bp2: "#1f2433",
  bps: "#0b0c10",
  bpd: "#d6d9e6",
  sw: 1.6
};

let boardCustom = { ...DEFAULT_BOARD_CUSTOM };
try {
  const savedCust = JSON.parse(localStorage.getItem(CUSTOM_BOARD_KEY) || "null");
  if (savedCust && typeof savedCust === "object") Object.assign(boardCustom, savedCust);
} catch (e) {}

const pieceSVG = (type) => {
  const k = String(type || "p").trim().toLowerCase().slice(-1);
  const shapeSet = PIECE_SHAPES[boardCustom.pieceShape] || PIECE_SHAPES.staunton;
  const paths = (shapeSet && shapeSet.paths) || PIECE_PATHS;
  const body = paths[k] || PIECE_PATHS[k] || PIECE_PATHS.p;
  return `<svg viewBox="0 0 45 45">${body}</svg>`;
};

function hexToRgba(hex, alpha) {
  const clean = String(hex || "#facc15").replace("#", "");
  if (clean.length !== 6) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function saveBoardCustomization() {
  try { localStorage.setItem(CUSTOM_BOARD_KEY, JSON.stringify(boardCustom)); } catch (e) {}
}

function applyBoardCustomization() {
  const st = document.documentElement.style;
  st.setProperty("--light", boardCustom.light);
  st.setProperty("--dark", boardCustom.dark);
  st.setProperty("--cl", boardCustom.cl);
  st.setProperty("--cd", boardCustom.cd);
  st.setProperty("--board-frame", boardCustom.frame);
  st.setProperty("--board-border", boardCustom.border);
  st.setProperty("--last-move-bg", hexToRgba(boardCustom.lastMove, 0.42));
  st.setProperty("--selected-ring", boardCustom.selected);
  st.setProperty("--wp-stroke", boardCustom.wps);
  st.setProperty("--wp-detail", boardCustom.wps);
  st.setProperty("--bp-stroke", boardCustom.bps);
  st.setProperty("--bp-detail", boardCustom.bpd);
  st.setProperty("--piece-sw", String(boardCustom.sw || 1.6));

  const s1 = document.getElementById("gw-custom-s1");
  const s2 = document.getElementById("gw-custom-s2");
  const bs1 = document.getElementById("gb-custom-s1");
  const bs2 = document.getElementById("gb-custom-s2");
  if (s1) s1.setAttribute("stop-color", boardCustom.wp1);
  if (s2) s2.setAttribute("stop-color", boardCustom.wp2);
  if (bs1) bs1.setAttribute("stop-color", boardCustom.bp1);
  if (bs2) bs2.setAttribute("stop-color", boardCustom.bp2);

  document.body.classList.toggle("hide-coords", !boardCustom.showCoords);
  document.body.dataset.pm = "custom";

  const themeBtn = document.getElementById("set-theme-btn");
  const tEntry = THEMES[boardCustom.boardPresetIdx];
  if (themeBtn) themeBtn.textContent = tEntry ? tEntry[0] : "Custom";

  const pieceBtn = document.getElementById("set-piece-btn");
  const shapeEntry = PIECE_SHAPES[boardCustom.pieceShape];
  if (pieceBtn) pieceBtn.textContent = shapeEntry ? shapeEntry.name : "Custom";

  syncCustomizerInputs();
  renderCustomizerPreview();
  if (typeof renderBoard === "function" && game) renderBoard();
}

function syncCustomizerInputs() {
  const map = {
    "cust-col-light": boardCustom.light,
    "cust-col-dark": boardCustom.dark,
    "cust-col-cl": boardCustom.cl,
    "cust-col-cd": boardCustom.cd,
    "cust-col-frame": boardCustom.frame,
    "cust-col-border": boardCustom.border,
    "cust-col-lastmove": boardCustom.lastMove,
    "cust-col-selected": boardCustom.selected,
    "cust-wp-s1": boardCustom.wp1,
    "cust-wp-s2": boardCustom.wp2,
    "cust-wp-stroke": boardCustom.wps,
    "cust-bp-s1": boardCustom.bp1,
    "cust-bp-s2": boardCustom.bp2,
    "cust-bp-stroke": boardCustom.bps,
    "cust-bp-detail": boardCustom.bpd,
    "cust-piece-sw": boardCustom.sw
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el && el.value !== String(val)) el.value = String(val);
  });
  const swLbl = document.getElementById("cust-sw-val");
  if (swLbl) swLbl.textContent = Number(boardCustom.sw || 1.6).toFixed(1);
  const coordBtn = document.getElementById("cust-toggle-coords-btn");
  if (coordBtn) {
    coordBtn.textContent = `Coords: ${boardCustom.showCoords ? "On" : "Off"}`;
    coordBtn.classList.toggle("on", !!boardCustom.showCoords);
  }
  const sumEl = document.getElementById("cust-active-summary");
  if (sumEl) {
    const bName = THEMES[boardCustom.boardPresetIdx] ? THEMES[boardCustom.boardPresetIdx][0] : "Custom Board";
    const sName = PIECE_SHAPES[boardCustom.pieceShape] ? PIECE_SHAPES[boardCustom.pieceShape].name : "Staunton";
    sumEl.textContent = `${bName} • ${sName}`;
  }
}

function renderCustomizerPreview() {
  const grid = document.getElementById("cust-mini-board");
  if (!grid) return;
  grid.innerHTML = "";
  const samplePieces = {
    "0,0": ["b", "r"], "0,1": ["b", "n"], "0,2": ["b", "b"], "0,3": ["b", "q"], "0,4": ["b", "k"], "0,5": ["b", "p"],
    "5,0": ["w", "r"], "5,1": ["w", "n"], "5,2": ["w", "b"], "5,3": ["w", "q"], "5,4": ["w", "k"], "5,5": ["w", "p"]
  };
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const sq = document.createElement("div");
      sq.className = "cust-mini-sq " + ((r + c) % 2 === 0 ? "light" : "dark");
      if ((r === 2 && c === 2) || (r === 3 && c === 3)) sq.classList.add("last-move");
      if (r === 4 && c === 2) sq.classList.add("selected");
      const p = samplePieces[`${r},${c}`];
      if (p) {
        const wrap = document.createElement("div");
        wrap.className = "piece-wrap " + (p[0] === "w" ? "white-piece" : "black-piece");
        wrap.innerHTML = pieceSVG(p[1]);
        sq.appendChild(wrap);
      }
      grid.appendChild(sq);
    }
  }
}

function renderCustomizerGrids() {
  const bGrid = document.getElementById("cust-board-presets-grid");
  const catEl = document.getElementById("cust-board-cat");
  const searchEl = document.getElementById("cust-board-search");
  if (bGrid) {
    const cat = catEl ? catEl.value : "ALL";
    const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    bGrid.innerHTML = "";
    THEMES.forEach((t, idx) => {
      if (cat !== "ALL" && t[5] !== cat) return;
      if (q && !t[0].toLowerCase().includes(q) && !String(t[5]).toLowerCase().includes(q)) return;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "cust-preset-card" + (boardCustom.boardPresetIdx === idx ? " active" : "");
      card.innerHTML = `
        <div class="cust-checker-swatch">
          <span style="background:${t[1]};"></span>
          <span style="background:${t[2]};"></span>
          <span style="background:${t[1]};"></span>
          <span style="background:${t[2]};"></span>
        </div>
        <div style="font-weight:800; font-size:13px; color:#ffffff;">${t[0]}</div>
        <div style="font-size:11px; color:#94a3b8;">${t[5] || "Theme"}</div>
      `;
      card.addEventListener("click", () => {
        boardCustom.boardPresetIdx = idx;
        boardCustom.light = t[1];
        boardCustom.dark = t[2];
        boardCustom.cl = t[3];
        boardCustom.cd = t[4];
        boardCustom.frame = t[6] || "#090d1a";
        boardCustom.border = t[7] || "#222f54";
        saveBoardCustomization();
        applyBoardCustomization();
        renderCustomizerGrids();
      });
      bGrid.appendChild(card);
    });
  }

  const sGrid = document.getElementById("cust-piece-shapes-grid");
  if (sGrid) {
    sGrid.innerHTML = "";
    Object.entries(PIECE_SHAPES).forEach(([key, info]) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "cust-shape-card" + (boardCustom.pieceShape === key ? " active" : "");
      card.innerHTML = `
        <div style="display:flex; gap:4px; align-items:center; justify-content:center;">
          <div class="piece-svg white-piece" style="width:32px; height:32px;"><svg viewBox="0 0 45 45">${info.paths.p || PIECE_PATHS.p}</svg></div>
          <div class="piece-svg black-piece" style="width:32px; height:32px;"><svg viewBox="0 0 45 45">${info.paths.n || PIECE_PATHS.n}</svg></div>
          <div class="piece-svg white-piece" style="width:32px; height:32px;"><svg viewBox="0 0 45 45">${info.paths.q || PIECE_PATHS.q}</svg></div>
        </div>
        <span>${info.name}</span>
      `;
      card.addEventListener("click", () => {
        boardCustom.pieceShape = key;
        saveBoardCustomization();
        applyBoardCustomization();
        renderCustomizerGrids();
      });
      sGrid.appendChild(card);
    });
  }

  const pGrid = document.getElementById("cust-piece-presets-grid");
  if (pGrid) {
    pGrid.innerHTML = "";
    PIECE_COLOR_PRESETS.forEach((p, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "cust-preset-card" + (boardCustom.piecePresetIdx === idx ? " active" : "");
      card.innerHTML = `
        <div class="cust-checker-swatch">
          <span style="background:${p.wp1};"></span>
          <span style="background:${p.wp2};"></span>
          <span style="background:${p.bp1};"></span>
          <span style="background:${p.bp2};"></span>
        </div>
        <div style="font-weight:800; font-size:12.5px; color:#ffffff;">${p.name}</div>
      `;
      card.addEventListener("click", () => {
        boardCustom.piecePresetIdx = idx;
        boardCustom.wp1 = p.wp1;
        boardCustom.wp2 = p.wp2;
        boardCustom.wps = p.wps;
        boardCustom.bp1 = p.bp1;
        boardCustom.bp2 = p.bp2;
        boardCustom.bps = p.bps;
        boardCustom.bpd = p.bpd;
        boardCustom.sw = p.sw;
        saveBoardCustomization();
        applyBoardCustomization();
        renderCustomizerGrids();
      });
      pGrid.appendChild(card);
    });
  }
}

(function initBoardCustomizer() {
  document.querySelectorAll(".cust-subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cust-subtab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.custTab;
      ["boards", "board-colors", "piece-shapes", "piece-colors"].forEach((pane) => {
        const el = document.getElementById(`cust-pane-${pane}`);
        if (el) el.style.display = pane === target ? "block" : "none";
      });
    });
  });

  const bindColorInput = (id, prop, clearPresetKey = null) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      boardCustom[prop] = el.value;
      if (clearPresetKey) boardCustom[clearPresetKey] = -1;
      saveBoardCustomization();
      applyBoardCustomization();
    });
  };

  bindColorInput("cust-col-light", "light", "boardPresetIdx");
  bindColorInput("cust-col-dark", "dark", "boardPresetIdx");
  bindColorInput("cust-col-cl", "cl", "boardPresetIdx");
  bindColorInput("cust-col-cd", "cd", "boardPresetIdx");
  bindColorInput("cust-col-frame", "frame", "boardPresetIdx");
  bindColorInput("cust-col-border", "border", "boardPresetIdx");
  bindColorInput("cust-col-lastmove", "lastMove");
  bindColorInput("cust-col-selected", "selected");
  bindColorInput("cust-wp-s1", "wp1", "piecePresetIdx");
  bindColorInput("cust-wp-s2", "wp2", "piecePresetIdx");
  bindColorInput("cust-wp-stroke", "wps", "piecePresetIdx");
  bindColorInput("cust-bp-s1", "bp1", "piecePresetIdx");
  bindColorInput("cust-bp-s2", "bp2", "piecePresetIdx");
  bindColorInput("cust-bp-stroke", "bps", "piecePresetIdx");
  bindColorInput("cust-bp-detail", "bpd", "piecePresetIdx");

  const swInput = document.getElementById("cust-piece-sw");
  if (swInput) {
    swInput.addEventListener("input", () => {
      boardCustom.sw = parseFloat(swInput.value) || 1.6;
      saveBoardCustomization();
      applyBoardCustomization();
    });
  }

  const coordBtn = document.getElementById("cust-toggle-coords-btn");
  if (coordBtn) {
    coordBtn.addEventListener("click", () => {
      boardCustom.showCoords = !boardCustom.showCoords;
      saveBoardCustomization();
      applyBoardCustomization();
    });
  }

  const catEl = document.getElementById("cust-board-cat");
  const searchEl = document.getElementById("cust-board-search");
  if (catEl) catEl.addEventListener("change", renderCustomizerGrids);
  if (searchEl) searchEl.addEventListener("input", renderCustomizerGrids);

  const randBtn = document.getElementById("cust-randomize-btn");
  if (randBtn) {
    randBtn.addEventListener("click", () => {
      const bIdx = Math.floor(Math.random() * THEMES.length);
      const t = THEMES[bIdx];
      const pIdx = Math.floor(Math.random() * PIECE_COLOR_PRESETS.length);
      const p = PIECE_COLOR_PRESETS[pIdx];
      const shapes = Object.keys(PIECE_SHAPES);
      boardCustom.boardPresetIdx = bIdx;
      boardCustom.light = t[1];
      boardCustom.dark = t[2];
      boardCustom.cl = t[3];
      boardCustom.cd = t[4];
      boardCustom.frame = t[6] || "#090d1a";
      boardCustom.border = t[7] || "#222f54";
      boardCustom.pieceShape = shapes[Math.floor(Math.random() * shapes.length)];
      boardCustom.piecePresetIdx = pIdx;
      boardCustom.wp1 = p.wp1;
      boardCustom.wp2 = p.wp2;
      boardCustom.wps = p.wps;
      boardCustom.bp1 = p.bp1;
      boardCustom.bp2 = p.bp2;
      boardCustom.bps = p.bps;
      boardCustom.bpd = p.bpd;
      boardCustom.sw = p.sw;
      saveBoardCustomization();
      applyBoardCustomization();
      renderCustomizerGrids();
    });
  }

  const resetBtn = document.getElementById("cust-reset-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      boardCustom = { ...DEFAULT_BOARD_CUSTOM };
      saveBoardCustomization();
      applyBoardCustomization();
      renderCustomizerGrids();
    });
  }

  renderCustomizerGrids();
  applyBoardCustomization();
})();

// --- Right-Click Arrows & Square Marks (+ Review & Explorer Arrows) ---
let markedSquares = new Set();
let drawnArrows = [];
let rightDragStart = null;
let liveArrowPoint = null;
let liveSq = null;

function isKnightDelta(a, b) {
  return Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) * Math.abs(a[1] - b[1]) === 2;
}

function clearAnnotations() {
  markedSquares.clear();
  drawnArrows = [];
  rightDragStart = null;
  liveArrowPoint = null;
  liveSq = null;
  renderArrows();
}

function renderArrows() {
  const svg = document.getElementById("arrow-overlay");
  const boardEl = document.getElementById("board");
  if (!svg || !boardEl) return;
  svg.innerHTML = "";
  const rect = boardEl.getBoundingClientRect();
  const w = rect.width || 640;
  const h = rect.height || 640;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);

  const center = (sq) => {
    const el = boardEl.querySelector(`[data-square="${sq}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [r.left - rect.left + r.width / 2, r.top - rect.top + r.height / 2];
  };

  function knightArrow(p1, p2, dx, dy, opacity, fill = "#38bdf8", stroke = "#0284c7") {
    const unit = w / 8, halfW = unit * 0.115, headW = unit * 0.68, headL = unit * 0.62;
    const corner = Math.abs(dx) > Math.abs(dy) ? [p2[0], p1[1]] : [p1[0], p2[1]];
    const u = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    const d1 = u(p1, corner), d2 = u(corner, p2), n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]];
    const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
    const tail = add(p1, d1, unit * 0.1), base = add(p2, d2, -headL), tip = add(p2, d2, -unit * 0.1);
    const lc = [corner[0] + (n1[0] + n2[0]) * halfW, corner[1] + (n1[1] + n2[1]) * halfW];
    const rc = [corner[0] - (n1[0] + n2[0]) * halfW, corner[1] - (n1[1] + n2[1]) * halfW];
    const pts = [add(tail, n1, halfW), lc, add(base, n2, halfW), add(base, n2, headW / 2), tip, add(base, n2, -headW / 2), add(base, n2, -halfW), rc, add(tail, n1, -halfW)];
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", pts.map((p) => p.join(",")).join(" "));
    poly.setAttribute("fill", fill);
    poly.setAttribute("fill-opacity", opacity);
    poly.setAttribute("stroke", stroke);
    poly.setAttribute("stroke-opacity", opacity * 0.45);
    poly.setAttribute("stroke-width", Math.max(1, unit * 0.018));
    poly.setAttribute("stroke-linejoin", "round");
    return poly;
  }

  function arrowShape(p1, p2, opacity = 0.82, knight = false, fill = "#38bdf8", stroke = "#0284c7") {
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy);
    if (len < 2) return null;
    if (knight) return knightArrow(p1, p2, dx, dy, opacity, fill, stroke);
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const unit = w / 8;
    const shaftW = unit * 0.23, headW = unit * 0.68, headL = unit * 0.62;
    const tip = [p2[0] - ux * unit * 0.1, p2[1] - uy * unit * 0.1];
    const base = [p2[0] - ux * headL, p2[1] - uy * headL];
    const tail = [p1[0] + ux * unit * 0.1, p1[1] + uy * unit * 0.1];
    const pts = [
      [tail[0] + nx * shaftW / 2, tail[1] + ny * shaftW / 2],
      [base[0] + nx * shaftW / 2, base[1] + ny * shaftW / 2],
      [base[0] + nx * headW / 2, base[1] + ny * headW / 2],
      tip,
      [base[0] - nx * headW / 2, base[1] - ny * headW / 2],
      [base[0] - nx * shaftW / 2, base[1] - ny * shaftW / 2],
      [tail[0] - nx * shaftW / 2, tail[1] - ny * shaftW / 2]
    ];
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", pts.map((p) => p.join(",")).join(" "));
    poly.setAttribute("fill", fill);
    poly.setAttribute("fill-opacity", opacity);
    poly.setAttribute("stroke", stroke);
    poly.setAttribute("stroke-opacity", opacity * 0.45);
    poly.setAttribute("stroke-width", Math.max(1, unit * 0.018));
    poly.setAttribute("stroke-linejoin", "round");
    return poly;
  }

  // Engine best-move arrow in Post-Game Review
  if (gameMode === "review" && reviewBestArrow) {
    const p1 = center(reviewBestArrow.from), p2 = center(reviewBestArrow.to);
    if (p1 && p2) {
      const shape = arrowShape(p1, p2, 0.86, isKnightDelta(reviewBestArrow.from, reviewBestArrow.to), "#22c55e", "#15803d");
      if (shape) svg.append(shape);
    }
  }

  // Dashed preview arrow for queued premove
  if (queuedPremove) {
    const p1 = center(queuedPremove.from), p2 = center(queuedPremove.to);
    if (p1 && p2) {
      const shape = arrowShape(p1, p2, 0.82, isKnightDelta(queuedPremove.from, queuedPremove.to), "rgba(244, 63, 94, 0.42)", "#fb7185");
      if (shape) {
        shape.setAttribute("stroke-dasharray", "10, 7");
        shape.setAttribute("stroke-width", Math.max(2.5, (w / 8) * 0.045));
        shape.setAttribute("stroke-opacity", "0.95");
        svg.append(shape);
      }
    }
  }

  drawnArrows.forEach((a) => {
    const p1 = center(a.from), p2 = center(a.to);
    if (p1 && p2) {
      const shape = arrowShape(p1, p2, 0.85, isKnightDelta(a.from, a.to), a.fill || "#38bdf8", a.stroke || "#0284c7");
      if (shape) {
        if (a.fresh) { shape.classList.add("arrow-pop"); a.fresh = false; }
        svg.append(shape);
      }
    }
  });

  if (rightDragStart && liveArrowPoint) {
    const p1 = center(rightDragStart);
    if (p1) {
      const tp = liveSq ? center(liveSq) : null;
      const shape = arrowShape(p1, tp || liveArrowPoint, 0.65, !!liveSq && isKnightDelta(rightDragStart, liveSq));
      if (shape) svg.append(shape);
    }
  }
}

// --- Board Rendering & Ghost Piece Dragging ---
let pieceDrag = null;
let suppressClick = false;

function renderBoard() {
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";
  const state = game ? game.board() : null;
  const inCheck = game && game.in_check();
  const turnColor = game ? game.turn() : "w";
  const viewColor = getBoardOrientation();

  // Clear frozen square if piece is no longer there
  if (frozenSquare && game && !game.get(frozenSquare)) {
    frozenSquare = null;
  }

  for (let displayR = 0; displayR < 8; displayR++) {
    for (let displayC = 0; displayC < 8; displayC++) {
      const r = viewColor === "w" ? displayR : 7 - displayR;
      const c = viewColor === "w" ? displayC : 7 - displayC;
      const fileChar = "abcdefgh"[c];
      const rankNum = 8 - r;
      const sqName = fileChar + rankNum;

      const sqEl = document.createElement("div");
      const isLight = (r + c) % 2 === 0;
      sqEl.className = "sq " + (isLight ? "light" : "dark");
      sqEl.dataset.square = sqName;

      if (lastMoveSquares.includes(sqName)) sqEl.classList.add("last-move");
      if (queuedPremove && queuedPremove.from === sqName) sqEl.classList.add("premove-from");
      if (queuedPremove && queuedPremove.to === sqName) sqEl.classList.add("premove-to");
      if (selectedSquare === sqName) sqEl.classList.add("selected");
      if (markedSquares.has(sqName)) sqEl.classList.add("marked-red");
      if (frozenSquare === sqName) sqEl.classList.add("frozen-piece");

      const piece = state ? state[r][c] : null;
      if (inCheck && piece && piece.type === "k" && piece.color === turnColor) {
        sqEl.classList.add("in-check");
      }

      if (legalTargets.includes(sqName)) {
        sqEl.classList.add(piece ? "legal-capture" : "legal-dot");
      }

      if (displayC === 0) {
        const rankSpan = document.createElement("span");
        rankSpan.className = "coord-rank";
        rankSpan.textContent = rankNum;
        sqEl.appendChild(rankSpan);
      }
      if (displayR === 7) {
        const fileSpan = document.createElement("span");
        fileSpan.className = "coord-file";
        fileSpan.textContent = fileChar;
        sqEl.appendChild(fileSpan);
      }

      if (frozenSquare === sqName && piece) {
        const ice = document.createElement("span");
        ice.className = "frozen-badge";
        ice.title = "Frozen by Big TTT!";
        ice.textContent = "❄️";
        sqEl.appendChild(ice);
      }

      if (piece) {
        const pWrap = document.createElement("div");
        pWrap.className = "piece-wrap " + (piece.color === "w" ? "white-piece" : "black-piece");
        if (fallenKingSq === sqName) pWrap.classList.add("fallen");
        pWrap.innerHTML = pieceSVG(piece.type);
        sqEl.appendChild(pWrap);
      }

      sqEl.addEventListener("contextmenu", (e) => e.preventDefault());
      sqEl.addEventListener("click", () => {
        if (suppressClick) { suppressClick = false; return; }
        handleSquareClick(sqName);
      });

      boardEl.appendChild(sqEl);
    }
  }

  renderArrows();
  updateHistoryPanel();
}

const boardElRef = document.getElementById("board");

boardElRef.addEventListener("pointerdown", (e) => {
  const cell = e.target.closest("[data-square]");
  if (!cell) return;

  if (e.button === 2) {
    e.preventDefault();
    if (queuedPremove || pendingPremove || premoveGateActive) {
      clearPremove(true);
      return;
    }
    rightDragStart = liveSq = cell.dataset.square;
    const br = boardElRef.getBoundingClientRect();
    const r = cell.getBoundingClientRect();
    liveArrowPoint = [r.left - br.left + r.width / 2, r.top - br.top + r.height / 2];
    renderArrows();
    return;
  }

  if (e.button !== 0) return;
  if (markedSquares.size > 0 || (drawnArrows.length > 0 && gameMode !== "explorer" && gameMode !== "coach")) {
    clearAnnotations();
    renderBoard();
  }

  const isPremove = canQueuePremoveNow();
  if (!game || !gameStarted || (!canMove && !isPremove) || game.game_over() || gameMode === "explorer" || gameMode === "review") return;
  const from = cell.dataset.square;
  if (frozenSquare && from === frozenSquare) {
    setBadge("❄️ Piece Frozen (Big TTT)", false);
    return;
  }
  const piece = game.get(from);
  const allowedColor = isPremove ? playerColor : getActiveColor();
  if (!piece || piece.color !== allowedColor) return;

  e.preventDefault();
  suppressClick = true;
  const wasSelected = selectedSquare === from;
  selectedSquare = from;
  legalTargets = isPremove
    ? getPremoveTargetsForSquare(from, piece)
    : getLegalTargetsForSquare(from, piece);
  renderBoard();

  const original = boardElRef.querySelector(`[data-square="${from}"] .piece-wrap`);
  if (original) original.style.visibility = "hidden";

  const sqSize = cell.getBoundingClientRect().width || 56;
  const ghostSize = Math.round(sqSize * 0.84);
  const ghost = document.createElement("div");
  ghost.className = "piece-svg " + (piece.color === "w" ? "white-piece" : "black-piece");
  ghost.innerHTML = pieceSVG(piece.type);
  Object.assign(ghost.style, {
    position: "fixed",
    left: e.clientX + "px",
    top: e.clientY + "px",
    width: ghostSize + "px",
    height: ghostSize + "px",
    zIndex: "1100",
    pointerEvents: "none",
    transform: "translate(-50%, -50%) scale(1.15)",
    filter: "drop-shadow(0 10px 8px #0008)"
  });
  document.body.append(ghost);
  pieceDrag = { from, ghost, original, pointerId: e.pointerId, wasSelected };
});

document.addEventListener("pointermove", (e) => {
  if (pieceDrag && e.pointerId === pieceDrag.pointerId) {
    e.preventDefault();
    pieceDrag.ghost.style.left = e.clientX + "px";
    pieceDrag.ghost.style.top = e.clientY + "px";
  }
  if (rightDragStart) {
    const r = boardElRef.getBoundingClientRect();
    liveArrowPoint = [e.clientX - r.left, e.clientY - r.top];
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-square]");
    const ns = t ? t.dataset.square : null;
    if (ns !== liveSq) {
      liveSq = ns;
      renderArrows();
    } else {
      renderArrows();
    }
  }
}, { passive: false });

document.addEventListener("pointerup", (e) => {
  if (e.button === 2 && rightDragStart) {
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-square]");
    const to = cell?.dataset.square, from = rightDragStart;
    rightDragStart = null;
    liveArrowPoint = null;
    liveSq = null;
    if (to) {
      if (from === to) {
        if (markedSquares.has(from)) markedSquares.delete(from);
        else markedSquares.add(from);
        renderBoard();
      } else {
        const idx = drawnArrows.findIndex((a) => a.from === from && a.to === to);
        if (idx >= 0) drawnArrows.splice(idx, 1);
        else {
          drawnArrows.push({ from, to, fresh: true });
        }
        renderArrows();
      }
    } else {
      renderArrows();
    }
  }

  if (!pieceDrag || e.pointerId !== pieceDrag.pointerId) return;
  const drag = pieceDrag;
  pieceDrag = null;
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-square]");
  const to = target?.dataset.square;

  if (drag.original) drag.original.style.visibility = "";
  drag.ghost.remove();

  if (to && to !== drag.from && legalTargets.includes(to)) {
    if (canQueuePremoveNow()) {
      attemptPremove(drag.from, to);
    } else {
      attemptMove(drag.from, to);
    }
    suppressClick = false;
  } else {
    const isClick = to === drag.from;
    if (!isClick || drag.wasSelected) {
      selectedSquare = null;
      legalTargets = [];
    }
    renderBoard();
    suppressClick = false;
  }
});

document.addEventListener("pointercancel", () => {
  if (pieceDrag) {
    if (pieceDrag.original) pieceDrag.original.style.visibility = "";
    pieceDrag.ghost.remove();
    pieceDrag = null;
    selectedSquare = null;
    legalTargets = [];
    suppressClick = false;
    renderBoard();
  }
  rightDragStart = null;
  liveArrowPoint = null;
  liveSq = null;
});

window.addEventListener("resize", () => renderArrows());

function getLegalTargetsForSquare(sqName, piece) {
  if (!game || !piece) return [];
  if (frozenSquare && sqName === frozenSquare) return [];
  const moves = game.moves({ square: sqName, verbose: true });
  let targets = moves.map((m) => m.to);
  if (isGambitSide(piece.color) && piece.type === "p") {
    targets = [...new Set([...targets, ...getGambitQueenTargets(sqName)])];
  }
  return targets;
}

function selectSquare(sqName) {
  const isPremove = canQueuePremoveNow();
  if (!game || !gameStarted || (!canMove && !isPremove) || game.game_over() || gameMode === "explorer" || gameMode === "review") return;
  if (frozenSquare && sqName === frozenSquare) {
    setBadge("❄️ Piece Frozen (Big TTT)", false);
    return;
  }
  const piece = game.get(sqName);
  const allowedColor = isPremove ? playerColor : getActiveColor();
  if (piece && piece.color === allowedColor) {
    selectedSquare = sqName;
    legalTargets = isPremove
      ? getPremoveTargetsForSquare(sqName, piece)
      : getLegalTargetsForSquare(sqName, piece);
  } else {
    selectedSquare = null;
    legalTargets = [];
  }
  renderBoard();
}

function handleSquareClick(sqName) {
  const isPremove = canQueuePremoveNow();
  if (!game || !gameStarted || (!canMove && !isPremove) || game.game_over() || gameMode === "explorer" || gameMode === "review") return;
  if (selectedSquare && legalTargets.includes(sqName)) {
    if (isPremove) {
      attemptPremove(selectedSquare, sqName);
    } else {
      attemptMove(selectedSquare, sqName);
    }
    return;
  }
  if (selectedSquare === sqName) {
    selectedSquare = null;
    legalTargets = [];
    renderBoard();
    return;
  }
  selectSquare(sqName);
}

// --- Board Controls: New Game, Resign, Flip ---
document.getElementById("reset-btn").addEventListener("click", () => {
  if (gameMode === "pvp") selectLocalPvp();
  else if (gameMode === "coach" && pendingCoachOpponent) openCoachOpeningPicker(pendingCoachOpponent);
  else if (gameMode === "explorer" && activeExplorerCourse) startExplorerCourse(activeExplorerCourse);
  else openPlayModal();
});

const resignModal = document.getElementById("resign-modal");
document.getElementById("resign-btn").addEventListener("click", () => {
  if (!game || !gameStarted || game.game_over()) return;
  resignModal.classList.add("active");
});
document.getElementById("cancel-resign-btn").addEventListener("click", () => resignModal.classList.remove("active"));
document.getElementById("confirm-resign-btn").addEventListener("click", () => {
  resignModal.classList.remove("active");
  if (!game || !gameStarted || game.game_over()) return;
  const loserColor = gameMode === "pvp" ? game.turn() : playerColor;
  const winnerSide = loserColor === "w" ? "Black" : "White";
  if (gameMode === "online" && onlineSocket && onlineSocket.readyState === WebSocket.OPEN) {
    onlineSocket.send(JSON.stringify({ t: "resign" }));
  }
  SFX.end();
  document.getElementById("status").textContent = `${loserColor === "w" ? "White" : "Black"} resigned. ${winnerSide} wins!`;
  handleMatchFinished(`${winnerSide} wins by resignation!`, winnerSide);
});

document.getElementById("flip-btn").addEventListener("click", () => {
  boardFlipped = !boardFlipped;
  renderBoard();
  updatePlayerBars(false);
  updateEvalBar(currentEvalCp);
});
