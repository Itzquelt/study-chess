// Premoves with Question Gate State
let queuedPremove = null;       // { from, to, promotion } locked in after answering correctly
let pendingPremove = null;      // { from, to, promotion } waiting on Question Gate
let premoveGateActive = false;  // true while Question Gate prompt is displayed
let pendingPromotionIsPremove = false;

function canQueuePremoveNow() {
  if (!game || !gameStarted || game.game_over()) return false;
  if (!["ai", "coach", "online"].includes(gameMode)) return false;
  return game.turn() !== playerColor;
}

function clearPremove(rerender = true) {
  const hadAny = !!(queuedPremove || pendingPremove || premoveGateActive);
  queuedPremove = null;
  pendingPremove = null;
  if (premoveGateActive) {
    premoveGateActive = false;
    if (swapTimer) { clearTimeout(swapTimer); swapTimer = null; }
    document.getElementById("quiz-box").style.display = "none";
    document.getElementById("countdown-bar").style.display = "none";
    if (canQueuePremoveNow()) {
      const oppName = currentOpponent ? currentOpponent.name : "Opponent";
      setBadge(gameMode === "online" ? `Waiting for ${oppName}...` : `${oppName} is thinking...`, true);
    }
  }
  if (hadAny && rerender) {
    selectedSquare = null;
    legalTargets = [];
    renderBoard();
  }
}

function getPremoveTargetsForSquare(sqName, piece) {
  if (!game || !piece || (frozenSquare && sqName === frozenSquare)) return [];
  const f = "abcdefgh".indexOf(sqName[0]);
  const r = parseInt(sqName[1], 10);
  if (f < 0 || r < 1 || r > 8) return [];

  const targets = new Set();
  const addSq = (nf, nr) => {
    if (nf >= 0 && nf < 8 && nr >= 1 && nr <= 8) {
      const sq = "abcdefgh"[nf] + nr;
      if (sq !== sqName && (!frozenSquare || sq !== frozenSquare)) targets.add(sq);
    }
  };
  const addRays = (dirs) => {
    dirs.forEach(([df, dr]) => {
      for (let step = 1; step <= 7; step++) {
        const nf = f + df * step;
        const nr = r + dr * step;
        if (nf < 0 || nf > 7 || nr < 1 || nr > 8) break;
        addSq(nf, nr);
      }
    });
  };

  if (piece.type === "p") {
    const dir = piece.color === "w" ? 1 : -1;
    const startRank = piece.color === "w" ? 2 : 7;
    addSq(f, r + dir);
    if (r === startRank) addSq(f, r + dir * 2);
    addSq(f - 1, r + dir);
    addSq(f + 1, r + dir);
    if (isGambitSide(piece.color)) {
      getGambitQueenTargets(sqName).forEach((sq) => targets.add(sq));
    }
  } else if (piece.type === "n") {
    [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(([df, dr]) => addSq(f + df, r + dr));
  } else if (piece.type === "b") {
    addRays([[-1,-1],[-1,1],[1,-1],[1,1]]);
  } else if (piece.type === "r") {
    addRays([[-1,0],[1,0],[0,-1],[0,1]]);
  } else if (piece.type === "q") {
    addRays([[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
  } else if (piece.type === "k") {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df !== 0 || dr !== 0) addSq(f + df, r + dr);
      }
    }
    const castlingRights = game.fen().split(" ")[2] || "";
    if (piece.color === "w" && sqName === "e1") {
      if (castlingRights.includes("K")) addSq(6, 1);
      if (castlingRights.includes("Q")) addSq(2, 1);
    } else if (piece.color === "b" && sqName === "e8") {
      if (castlingRights.includes("k")) addSq(6, 8);
      if (castlingRights.includes("q")) addSq(2, 8);
    }
  }

  return [...targets];
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (queuedPremove || pendingPremove || premoveGateActive) {
      clearPremove(true);
    } else if (selectedSquare) {
      selectedSquare = null;
      legalTargets = [];
      renderBoard();
    }
  }
});

// --- Pawn Promotion Modal ---
const promotionModal = document.getElementById("promotion-modal");

function openPromotionModal(fromSq, toSq, color, isPremove = false) {
  pendingPromotion = { from: fromSq, to: toSq };
  pendingPromotionIsPremove = isPremove;
  const choicesEl = document.getElementById("promo-choices");
  choicesEl.innerHTML = "";

  const options = [
    { type: "q", label: "Queen" },
    { type: "r", label: "Rook" },
    { type: "b", label: "Bishop" },
    { type: "n", label: "Knight" }
  ];

  options.forEach(({ type, label }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "promo-btn";
    btn.innerHTML = `<div class="piece-svg ${color === "w" ? "white-piece" : "black-piece"}">${pieceSVG(type)}</div><span>${label}</span>`;
    btn.addEventListener("click", () => {
      const pending = pendingPromotion;
      const wasPremove = pendingPromotionIsPremove;
      closePromotionModal();
      if (pending) {
        if (wasPremove) {
          queuePremoveWithGate(pending.from, pending.to, type);
        } else {
          finalizeMove(pending.from, pending.to, type);
        }
      }
    });
    choicesEl.appendChild(btn);
  });

  promotionModal.classList.add("active");
}

function closePromotionModal() {
  pendingPromotion = null;
  pendingPromotionIsPremove = false;
  promotionModal.classList.remove("active");
}

function attemptPremove(fromSq, toSq) {
  if (!canQueuePremoveNow()) return;
  if (frozenSquare && fromSq === frozenSquare) return;

  const piece = game.get(fromSq);
  if (!piece || piece.color !== playerColor) return;

  const validTargets = getPremoveTargetsForSquare(fromSq, piece);
  if (!validTargets.includes(toSq)) {
    selectedSquare = null;
    legalTargets = [];
    renderBoard();
    return;
  }

  selectedSquare = null;
  legalTargets = [];
  renderBoard();

  const isPromotion = piece.type === "p" &&
    ((playerColor === "w" && toSq[1] === "8") || (playerColor === "b" && toSq[1] === "1"));

  if (isPromotion) {
    openPromotionModal(fromSq, toSq, playerColor, true);
    return;
  }

  queuePremoveWithGate(fromSq, toSq, "q");
}

function queuePremoveWithGate(fromSq, toSq, promoType = "q") {
  if (!canQueuePremoveNow()) return;

  const pool = getActiveQuestionPool();
  if (!pool.length) {
    setBadge("Load a CSV set first!", true);
    return;
  }

  // Mandatory Question Gate BEFORE the premove is locked in
  pendingPremove = { from: fromSq, to: toSq, promotion: promoType };
  premoveGateActive = true;
  setBadge("⚡ Answer to Lock In Premove", true);

  let idx;
  if (pool.length === 1) {
    idx = 0;
  } else {
    do {
      idx = Math.floor(Math.random() * pool.length);
    } while (idx === lastQuestionIndex);
  }
  lastQuestionIndex = idx;
  const item = pool[idx];

  const quizBox = document.getElementById("quiz-box");
  const qText = document.getElementById("q-text");
  const qOpts = document.getElementById("q-options");
  const fb = document.getElementById("feedback");
  const bar = document.getElementById("countdown-bar");

  quizBox.style.display = "block";
  bar.style.display = "none";
  fb.style.color = "#38bdf8";
  fb.textContent = `Premove Gate (${fromSq.toUpperCase()} → ${toSq.toUpperCase()}): Answer correctly to lock in.`;
  qText.textContent = item.q;
  qOpts.innerHTML = "";

  const shuffled = [...item.options].sort(() => Math.random() - 0.5);
  shuffled.forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt-btn";
    btn.textContent = opt;
    btn.addEventListener("click", () => handlePremoveGateChoice(btn, opt === item.correct));
    qOpts.appendChild(btn);
  });
}

function handlePremoveGateChoice(btnEl, isCorrect) {
  const fb = document.getElementById("feedback");
  const allBtns = document.querySelectorAll("#q-options .opt-btn");
  allBtns.forEach((b) => (b.disabled = true));

  const pm = pendingPremove;
  pendingPremove = null;
  premoveGateActive = false;

  if (!game || !gameStarted || game.game_over() || !pm) return;

  // If opponent already moved while answering the Premove Question Gate
  if (game.turn() === playerColor) {
    if (isCorrect) {
      btnEl.classList.add("correct-highlight");
      streak++;
      updateStreakDisplay();
      queuedPremove = pm;
      processTurnAfterOpponentMove();
    } else {
      btnEl.classList.add("wrong-highlight");
      streak = 0;
      updateStreakDisplay();
      fb.style.color = "#fda4af";
      fb.textContent = "Incorrect! Premove rejected — loading a new question in 1.4s...";
      const bar = document.getElementById("countdown-bar");
      const fill = bar.querySelector(".progress-bar");
      bar.style.display = "block";
      fill.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: 1400, easing: "linear" });
      swapTimer = setTimeout(() => askQuestion(), 1400);
    }
    return;
  }

  if (isCorrect) {
    btnEl.classList.add("correct-highlight");
    streak++;
    updateStreakDisplay();

    queuedPremove = pm;
    fb.style.color = "#4ade80";
    fb.textContent = `Correct! Premove locked in (${queuedPremove.from.toUpperCase()} → ${queuedPremove.to.toUpperCase()}). Right-click or Esc to clear.`;
    setBadge("⚡ Premove Queued (Esc to Clear)", false);
    renderBoard();
  } else {
    btnEl.classList.add("wrong-highlight");
    streak = 0;
    updateStreakDisplay();

    selectedSquare = null;
    legalTargets = [];

    fb.style.color = "#fda4af";
    fb.textContent = "Incorrect! Premove rejected — try queuing again to answer a new question.";
    const oppName = currentOpponent ? currentOpponent.name : "Opponent";
    setBadge(gameMode === "online" ? `Waiting for ${oppName}...` : `${oppName} is thinking...`, true);
    renderBoard();
  }
}

function processTurnAfterOpponentMove() {
  if (!game || !gameStarted || game.game_over()) {
    queuedPremove = null;
    pendingPremove = null;
    premoveGateActive = false;
    return;
  }

  if (gameMode === "coach") updateCoachGuidance();

  // Keep the active Premove Question Gate open if the player is currently answering it
  if (premoveGateActive && pendingPremove) {
    setBadge("⚡ Answer to Unlock Move", true);
    return;
  }

  if (queuedPremove) {
    const pm = queuedPremove;
    queuedPremove = null;
    closePromotionModal();

    const piece = game.get(pm.from);
    const isFrozen = frozenSquare && pm.from === frozenSquare;
    const isLegalStandard = !isFrozen && piece && piece.color === playerColor &&
      game.moves({ square: pm.from, verbose: true }).some((m) => m.to === pm.to);
    const isLegalGambit = !isFrozen && isGambitPawnAt(pm.from) &&
      getGambitQueenTargets(pm.from).includes(pm.to);

    if (isLegalStandard) {
      canMove = true;
      finalizeMove(pm.from, pm.to, pm.promotion || "q");
      return;
    } else if (isLegalGambit) {
      canMove = true;
      finalizeGambitMove(pm.from, pm.to);
      return;
    } else {
      selectedSquare = null;
      legalTargets = [];
      renderBoard();
      askQuestion();
      const fb = document.getElementById("feedback");
      if (fb) {
        fb.style.color = "#fbbf24";
        fb.textContent = "Queued premove canceled (illegal after opponent's move).";
      }
      return;
    }
  }

  askQuestion();
}

document.getElementById("cancel-promo-btn").addEventListener("click", () => {
  closePromotionModal();
  selectedSquare = null;
  legalTargets = [];
  renderBoard();
});

function attemptMove(fromSq, toSq) {
  if (!game || !gameStarted || !canMove || game.game_over()) return;
  if (frozenSquare && fromSq === frozenSquare) return;

  const matchingMoves = game
    .moves({ square: fromSq, verbose: true })
    .filter((m) => m.to === toSq);

  if (!matchingMoves.length) {
    if (isGambitPawnAt(fromSq) && getGambitQueenTargets(fromSq).includes(toSq)) {
      finalizeGambitMove(fromSq, toSq);
      return;
    }
    selectedSquare = null;
    legalTargets = [];
    renderBoard();
    return;
  }

  const isPromotion = matchingMoves.some((m) => m.promotion || m.flags.includes("p"));
  if (isPromotion) {
    openPromotionModal(fromSq, toSq, getActiveColor());
    return;
  }

  finalizeMove(fromSq, toSq, "q");
}

function afterMoveEffects(move, moverColor) {
  playMoveSound(move);
  if (move.captured) {
    captureFx(move, moverColor);
  } else {
    const lp = document.querySelector(`#board [data-square="${move.to}"] .piece-wrap`);
    if (lp) lp.animate([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 190, easing: "ease-out" });
  }
  if (game.in_checkmate()) {
    checkmateFx();
  } else if (game.in_check()) {
    checkFx();
  }
}

// --- Record Move Evaluation & Trigger Mid-Game Pop-Ups ---
function recordAndAnalyzeMove(fenBefore, moveObj, isHumanPlayerMove) {
  const fenAfter = game.fen();
  const ply = gameMoveRecords.length + 1;
  const isBook = !!detectOpeningName() && ply <= 14;

  // Fast tactical evaluation before & after move
  const tempBefore = new Chess(fenBefore);
  const evalBefore = quickAnalyzePosition(tempBefore, 2);
  const bestMoveInfo = getEngineBestMoveInfo(tempBefore, 2);

  const tempAfter = new Chess(fenAfter);
  const evalAfter = tempAfter.in_checkmate()
    ? (moveObj.color === "w" ? 99999 : -99999)
    : quickAnalyzePosition(tempAfter, 2);

  const sign = moveObj.color === "w" ? 1 : -1;
  const playerGain = (evalAfter - evalBefore) * sign; // positive = improved position
  const cpLoss = Math.max(0, (bestMoveInfo.evalWhite - evalAfter) * sign);
  const isSacrifice = !moveObj.captured && isSquareAttackedByOpponent(tempAfter, moveObj.to, moveObj.color);

  let classification = "Good";
  let comment = "Solid developing move maintaining balance.";

  if (tempAfter.in_checkmate()) {
    classification = "Best";
    comment = `Checkmate! ${moveObj.san} finishes the game decisively.`;
  } else if (isBook && cpLoss < 95) {
    classification = "Book";
    comment = `Standard opening theory (${detectOpeningName()}).`;
  } else if (cpLoss >= 220) {
    classification = "Blunder";
    comment = `Blunder! Drops significant material or tactical control.${bestMoveInfo.san ? ` ${bestMoveInfo.san} was much stronger.` : ""}`;
  } else if (cpLoss >= 110) {
    classification = "Mistake";
    comment = `Mistake that concedes initiative.${bestMoveInfo.san ? ` Better was ${bestMoveInfo.san}.` : ""}`;
  } else if (cpLoss >= 55) {
    classification = "Inaccuracy";
    comment = `Slightly passive or imprecise.${bestMoveInfo.san ? ` ${bestMoveInfo.san} kept tighter control.` : ""}`;
  } else if (
    (isSacrifice && evalAfter * sign >= 80 && cpLoss <= 35) ||
    (playerGain >= 190 && cpLoss <= 25 && ply > 6)
  ) {
    classification = "Brilliant";
    comment = `Brilliant! Finds an incisive tactical shot that seizes the advantage.`;
  } else if (playerGain >= 95 && cpLoss <= 20) {
    classification = "Great";
    comment = `Great move! Capitalizes accurately on the opponent's position.`;
  } else if (cpLoss <= 25 || (bestMoveInfo.san && bestMoveInfo.san === moveObj.san)) {
    classification = "Best";
    comment = `Top engine choice — keeps maximum pressure and harmony.`;
  }

  gameMoveRecords.push({
    ply,
    san: moveObj.san,
    from: moveObj.from,
    to: moveObj.to,
    color: moveObj.color,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    bestSan: bestMoveInfo.san || moveObj.san,
    bestFrom: bestMoveInfo.from || moveObj.from,
    bestTo: bestMoveInfo.to || moveObj.to,
    classification,
    comment
  });

  currentEvalCp = evalAfter;

  // Trigger Mid-Game Pop-Up Images when the human player makes Brilliant, Blunder, or Checkmate
  if (isHumanPlayerMove) {
    if (tempAfter.in_checkmate()) {
      triggerMovePopup("checkmate");
    } else if (classification === "Brilliant") {
      triggerMovePopup("brilliant");
    } else if (classification === "Blunder") {
      triggerMovePopup("blunder");
    }
  }
}

function isSquareAttackedByOpponent(chessInst, sq, friendlyColor) {
  const oppColor = friendlyColor === "w" ? "b" : "w";
  const parts = chessInst.fen().split(" ");
  parts[1] = oppColor;
  parts[3] = "-";
  try {
    const probe = new Chess(parts.join(" "));
    return probe.moves({ verbose: true }).some((m) => m.to === sq);
  } catch (e) {
    return false;
  }
}

function finalizeMove(fromSq, toSq, promoType) {
  if (!game || !gameStarted || !canMove || game.game_over()) return;
  const moverColor = game.turn();
  const fenBefore = game.fen();
  const move = game.move({ from: fromSq, to: toSq, promotion: promoType });
  selectedSquare = null;
  legalTargets = [];

  if (move === null) {
    renderBoard();
    return;
  }

  if (frozenSquare && move.to === frozenSquare) {
    frozenSquare = null; // Frozen piece was captured
  }

  clearAnnotations();
  lastMoveSquares = [move.from, move.to];
  canMove = false;

  if (gameMode === "online" && onlineSocket && onlineSocket.readyState === WebSocket.OPEN) {
    onlineSocket.send(JSON.stringify({
      t: "m", f: fromSq, to: toSq, p: promoType,
      tc: activeTimeControl.key, wMs: clocks.w, bMs: clocks.b
    }));
  }

  recordAndAnalyzeMove(fenBefore, move, true);
  renderBoard();
  afterMoveEffects(move, moverColor);
  updateStatus();
  if (game.game_over()) return;
  applyClockIncrement(moverColor);

  if (gameMode === "pvp") {
    askQuestion();
  } else if (gameMode === "online") {
    const oppName = currentOpponent ? currentOpponent.name : "Opponent";
    setBadge(`Waiting for ${oppName}...`, true);
  } else {
    const oppName = currentOpponent ? currentOpponent.name : "AI";
    setBadge(`${oppName} is thinking...`, true);
    updatePlayerBars(true);
    aiTimeout = setTimeout(makeAIMove, 260);
  }
}

// --- Online Easter Eggs: "Big TTT" (Freezes 1 Random Piece) & "AIien Gambit" ---
const GAMBIT_NAME = "AIien Gambit";
const BIG_TTT_NAME = "Big TTT";

function isBigTTTName(name) {
  return typeof name === "string" && name.trim() === BIG_TTT_NAME;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDeterministicFrozenSquare(seedStr) {
  // All 30 non-king starting squares on a standard chess board
  const candidateSquares = [
    "a1","b1","c1","d1","f1","g1","h1",
    "a2","b2","c2","d2","e2","f2","g2","h2",
    "a7","b7","c7","d7","e7","f7","g7","h7",
    "a8","b8","c8","d8","f8","g8","h8"
  ];
  const idx = hashSeed(seedStr || "BIGTTT") % candidateSquares.length;
  return candidateSquares[idx];
}

function isGambitName(name) {
  return typeof name === "string" && name.trim() === GAMBIT_NAME;
}

function isGambitSide(color) {
  if (gameMode !== "online") return false;
  if (color === playerColor) return isGambitName(onlineUsername);
  return isGambitName(currentOpponent && currentOpponent.name);
}

function isGambitPawnAt(square) {
  if (!game || (frozenSquare && square === frozenSquare)) return false;
  const piece = game.get(square);
  return !!piece && piece.type === "p" && piece.color === game.turn() && isGambitSide(piece.color);
}

function getGambitQueenTargets(square) {
  if (frozenSquare && square === frozenSquare) return [];
  const piece = game && game.get(square);
  if (!piece || piece.type !== "p" || !isGambitSide(piece.color)) return [];
  const shadow = new Chess(game.fen());
  shadow.remove(square);
  shadow.put({ type: "q", color: piece.color }, square);
  return shadow
    .moves({ square, verbose: true })
    .filter((m) => {
      if (piece.color === "w" && m.to[1] === "1") return false;
      if (piece.color === "b" && m.to[1] === "8") return false;
      return true;
    })
    .map((m) => m.to);
}

function applyGambitMove(fromSq, toSq, promoType) {
  if (!game || (frozenSquare && fromSq === frozenSquare)) return null;
  const piece = game.get(fromSq);
  if (!piece || piece.type !== "p" || !isGambitSide(piece.color)) return null;
  const color = piece.color;
  const isPromotion = (color === "w" && toSq[1] === "8") || (color === "b" && toSq[1] === "1");

  game.remove(fromSq);
  game.put({ type: "q", color }, fromSq);
  const move = game.move({
    from: fromSq,
    to: toSq,
    promotion: isPromotion ? (promoType || "q") : undefined
  });
  if (!move) {
    game.remove(fromSq);
    game.put({ type: "p", color }, fromSq);
    return null;
  }

  if (!isPromotion) {
    const landed = game.get(toSq);
    if (landed && landed.type === "q") {
      game.remove(toSq);
      game.put({ type: "p", color }, toSq);
    }
  }

  game.load(game.fen());
  return move;
}

function finalizeGambitMove(fromSq, toSq) {
  if (!game || !gameStarted || !canMove || game.game_over()) return;
  const moverColor = game.turn();
  const fenBefore = game.fen();
  const move = applyGambitMove(fromSq, toSq, "q");
  selectedSquare = null;
  legalTargets = [];

  if (!move) {
    renderBoard();
    return;
  }

  if (frozenSquare && move.to === frozenSquare) frozenSquare = null;
  clearAnnotations();
  lastMoveSquares = [move.from, move.to];
  canMove = false;

  if (gameMode === "online" && onlineSocket && onlineSocket.readyState === WebSocket.OPEN) {
    onlineSocket.send(JSON.stringify({
      t: "m", f: fromSq, to: toSq, p: "q",
      tc: activeTimeControl.key, wMs: clocks.w, bMs: clocks.b
    }));
  }

  recordAndAnalyzeMove(fenBefore, move, true);
  renderBoard();
  afterMoveEffects(move, moverColor);
  updateStatus();
  if (game.game_over()) return;
  applyClockIncrement(moverColor);

  const oppName = currentOpponent ? currentOpponent.name : "Opponent";
  setBadge(`Waiting for ${oppName}...`, true);
}

// =========================================================================
// OPENING BOOK DATA (Loads from public/openings.json)
// Fallback array for instant availability while JSON loads
// =========================================================================
const FALLBACK_OPENINGS = [
  ["C77", "Ruy Lopez: Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6"],
  ["C50", "Italian Game", "e4 e5 Nf3 Nc6 Bc4"],
  ["B84", "Sicilian Defense: Najdorf Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"],
  ["D20", "Queen's Gambit Declined", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 cxd5 exd5 Bg3"],
  ["C12", "French Defense: Classical Variation", "e4 e6 d4 d5 Nc3 Nf6 Bg5"],
  ["A80", "King's Indian Defense", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6"],
  ["A30", "English Opening: Symmetrical Variation", "c4 c5 Nc3 Nf6 g3 g6"]
];

let OPENINGS_DB = [];
let OPENING_TREE = { children: {}, openings: [] };
let EXPLORER_COURSES = [];

function initOpeningsData(sourceList) {
  OPENINGS_DB = sourceList
    .map((row) => {
      const eco = row[0];
      const name = row[1];
      const line = row.length >= 4 ? row[3] : row[2];
      return { eco, name, line };
    })
    .filter((item) => item.line && item.line.trim().length > 0)
    .map(({ eco, name, line }) => ({
      eco,
      name,
      moves: line.trim().split(/\s+/)
    }));

  OPENING_TREE = { children: {}, openings: [] };
  OPENINGS_DB.forEach((entry) => {
    let node = OPENING_TREE;
    entry.moves.forEach((san, idx) => {
      if (!node.children[san]) {
        node.children[san] = { san, weight: 0, children: {}, openings: [] };
      }
      node = node.children[san];
      node.weight += Math.max(1, 14 - idx);
      node.openings.push(entry);
    });
  });

  if (typeof generateUnlimitedCourses === "function" && typeof EXPLORER_COURSES !== "undefined") {
    EXPLORER_COURSES = generateUnlimitedCourses();
    if (typeof updateExplorerCounts === "function") updateExplorerCounts();
  }
}

initOpeningsData(FALLBACK_OPENINGS);

async function loadExternalOpenings() {
  const paths = ["/openings.json", "openings.json"];
  for (const path of paths) {
    try {
      const res = await fetch(path);
      if (!res.ok) continue;
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.openings || []);
      if (list.length > 0) {
        initOpeningsData(list);
        if (typeof renderExplorerCourseList === "function") renderExplorerCourseList();
        if (typeof updateHistoryPanel === "function") updateHistoryPanel();
        console.log(`Loaded ${list.length} openings from ${path}`);
        return;
      }
    } catch (err) {
      // Try next path
    }
  }
  console.warn("Could not fetch openings.json; using fallback openings.");
}

loadExternalOpenings();

function detectOpeningName(customHistory = null) {
  const hist = customHistory || (game ? game.history() : []);
  if (!hist || hist.length === 0) return "";
  let node = OPENING_TREE;
  let bestMatch = null;
  for (let i = 0; i < hist.length; i++) {
    const next = node.children[hist[i]];
    if (!next) break;
    node = next;
    if (node.openings.length > 0) {
      const exact = node.openings.find((o) => o.moves.length === i + 1);
      bestMatch = exact || node.openings[0];
    }
  }
  return bestMatch ? `${bestMatch.eco}: ${bestMatch.name}` : "";
}

function getBookMove(chessInst, style = "balanced") {
  if (!chessInst) return null;
  const hist = chessInst.history();
  if (hist.length > 16) return null;
  let node = OPENING_TREE;
  for (let i = 0; i < hist.length; i++) {
    node = node.children[hist[i]];
    if (!node) return null;
  }
  const candidates = Object.values(node.children);
  if (!candidates.length) return null;

  if (style === "chaotic" && hist.length >= 3 && Math.random() < 0.72) return null;

  const legalMoves = chessInst.moves({ verbose: true });
  const valid = [];
  let totalWeight = 0;

  candidates.forEach((cand) => {
    const match = legalMoves.find((m) => m.san === cand.san);
    if (match) {
      let w = cand.weight;
      if (style === "tal" || style === "aggressive" || style === "tricky") {
        if (cand.openings.some((o) => /Gambit|Attack|Sicilian|King's Indian|Dragon|Najdorf|Marshall/.test(o.name))) {
          w *= 1.8;
        }
      } else if (style === "fischer" || style === "positional") {
        if (cand.openings.some((o) => /Ruy Lopez|Queen's Gambit|Catalan|Italian|Caro-Kann|Nimzo/.test(o.name))) {
          w *= 1.6;
        }
      }
      valid.push({ move: match, weight: w });
      totalWeight += w;
    }
  });

  if (!valid.length) return null;
  let r = Math.random() * totalWeight;
  for (const item of valid) {
    r -= item.weight;
    if (r <= 0) return item.move;
  }
  return valid[0].move;
}

// =========================================================================
// 2. STRONGER CHESS ENGINE (6-Piece PST, Positional Eval, TT & Quiescence)
// =========================================================================
const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 920, k: 20000 };

const PST_PAWN_MG = [
   0,   0,   0,   0,   0,   0,   0,   0,
  55,  60,  60,  50,  50,  60,  60,  55,
  14,  16,  24,  34,  34,  24,  16,  14,
   6,   8,  14,  28,  28,  14,   8,   6,
   0,   2,   6,  24,  24,   6,   2,   0,
   4,  -4,  -8,   2,   2,  -8,  -4,   4,
   6,  10,  10, -22, -22,  10,  10,   6,
   0,   0,   0,   0,   0,   0,   0,   0
];

const PST_PAWN_EG = [
   0,   0,   0,   0,   0,   0,   0,   0,
  85,  88,  90,  92,  92,  90,  88,  85,
  52,  54,  56,  58,  58,  56,  54,  52,
  28,  30,  32,  34,  34,  32,  30,  28,
  14,  15,  16,  18,  18,  16,  15,  14,
   6,   6,   6,   8,   8,   6,   6,   6,
   2,   2,   2,   2,   2,   2,   2,   2,
   0,   0,   0,   0,   0,   0,   0,   0
];

const PST_KNIGHT = [
  -50, -38, -28, -28, -28, -28, -38, -50,
  -38, -18,   0,   4,   4,   0, -18, -38,
  -28,   4,  14,  18,  18,  14,   4, -28,
  -28,   6,  18,  24,  24,  18,   6, -28,
  -28,   2,  16,  22,  22,  16,   2, -28,
  -28,   6,  12,  16,  16,  12,   6, -28,
  -38, -18,   0,   4,   4,   0, -18, -38,
  -50, -38, -28, -28, -28, -28, -38, -50
];

const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10,   4,   0,   2,   2,   0,   4, -10,
  -10,   6,   8,  12,  12,   8,   6, -10,
  -10,   4,  12,  14,  14,  12,   4, -10,
  -10,   6,  10,  14,  14,  10,   6, -10,
  -10,  10,  10,  10,  10,  10,  10, -10,
  -10,   8,   0,   0,   0,   0,   8, -10,
  -20, -10, -12, -10, -10, -12, -10, -20
];

const PST_ROOK = [
   4,   6,   8,  10,  10,   8,   6,   4,
  14,  18,  18,  18,  18,  18,  18,  14,
  -4,   0,   2,   4,   4,   2,   0,  -4,
  -4,   0,   2,   4,   4,   2,   0,  -4,
  -4,   0,   2,   4,   4,   2,   0,  -4,
  -4,   0,   2,   4,   4,   2,   0,  -4,
  -4,   0,   2,   4,   4,   2,   0,  -4,
   0,   0,   4,  10,  10,   6,   0,   0
];

const PST_QUEEN = [
  -20, -10, -10,  -5,  -5, -10, -10, -20,
  -10,   0,   2,   2,   2,   2,   0, -10,
  -10,   2,   6,   6,   6,   6,   2, -10,
   -5,   2,   6,   8,   8,   6,   2,  -5,
    0,   2,   6,   8,   8,   6,   2,  -5,
  -10,   4,   6,   6,   6,   6,   2, -10,
  -10,   0,   4,   2,   2,   0,   0, -10,
  -20, -10, -10,  -5,  -5, -10, -10, -20
];

const PST_KING_MG = [
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -35, -45, -45, -55, -55, -45, -45, -35,
  -25, -35, -35, -45, -45, -35, -35, -25,
  -15, -25, -25, -25, -25, -25, -25, -15,
   18,  22,  -4, -12, -12,  -4,  22,  18,
   20,  32,  16, -10,   0,  10,  34,  22
];

const PST_KING_EG = [
  -50, -30, -20, -20, -20, -20, -30, -50,
  -30, -10,   4,   8,   8,   4, -10, -30,
  -20,   4,  18,  24,  24,  18,   4, -20,
  -20,   8,  24,  30,  30,  24,   8, -20,
  -20,   8,  24,  30,  30,  24,   8, -20,
  -20,   4,  18,  24,  24,  18,   4, -20,
  -30, -10,   4,   8,   8,   4, -10, -30,
  -50, -30, -20, -20, -20, -20, -30, -50
];

function evaluateBoard(chessInst, style = "balanced") {
  if (chessInst.in_checkmate()) {
    return chessInst.turn() === "w" ? -99999 : 99999;
  }
  if (chessInst.in_draw() || chessInst.in_stalemate() || chessInst.in_threefold_repetition()) {
    return 0;
  }

  const b = chessInst.board();
  let mgWhite = 0, mgBlack = 0;
  let egWhite = 0, egBlack = 0;
  let phase = 0;

  let wBishops = 0, bBishops = 0;
  const wPawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const wPawnMinRank = [8, 8, 8, 8, 8, 8, 8, 8];
  const bPawnMaxRank = [-1, -1, -1, -1, -1, -1, -1, -1];
  const wRooks = [], bRooks = [];
  let wKingPos = null, bKingPos = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      const isW = p.color === "w";
      const idx = isW ? r * 8 + c : (7 - r) * 8 + c;
      const base = PIECE_VALUES[p.type];

      if (p.type === "p") {
        if (isW) {
          mgWhite += base + PST_PAWN_MG[idx];
          egWhite += base + PST_PAWN_EG[idx];
          wPawnsPerFile[c]++;
          if (r < wPawnMinRank[c]) wPawnMinRank[c] = r;
        } else {
          mgBlack += base + PST_PAWN_MG[idx];
          egBlack += base + PST_PAWN_EG[idx];
          bPawnsPerFile[c]++;
          if (r > bPawnMaxRank[c]) bPawnMaxRank[c] = r;
        }
      } else if (p.type === "n") {
        phase += 1;
        const val = base + PST_KNIGHT[idx];
        if (isW) { mgWhite += val; egWhite += val; }
        else { mgBlack += val; egBlack += val; }
      } else if (p.type === "b") {
        phase += 1;
        const val = base + PST_BISHOP[idx];
        if (isW) { mgWhite += val; egWhite += val; wBishops++; }
        else { mgBlack += val; egBlack += val; bBishops++; }
      } else if (p.type === "r") {
        phase += 2;
        const val = base + PST_ROOK[idx];
        if (isW) { mgWhite += val; egWhite += val; wRooks.push([r, c]); }
        else { mgBlack += val; egBlack += val; bRooks.push([r, c]); }
      } else if (p.type === "q") {
        phase += 4;
        const val = base + PST_QUEEN[idx];
        if (isW) { mgWhite += val; egWhite += val; }
        else { mgBlack += val; egBlack += val; }
      } else if (p.type === "k") {
        if (isW) {
          mgWhite += PST_KING_MG[idx];
          egWhite += PST_KING_EG[idx];
          wKingPos = [r, c];
        } else {
          mgBlack += PST_KING_MG[idx];
          egBlack += PST_KING_EG[idx];
          bKingPos = [r, c];
        }
      }
    }
  }

  // Bishop Pair Bonus
  const bishopBonus = (style === "fischer" || style === "positional") ? 54 : 42;
  if (wBishops >= 2) { mgWhite += bishopBonus; egWhite += bishopBonus + 10; }
  if (bBishops >= 2) { mgBlack += bishopBonus; egBlack += bishopBonus + 10; }

  // Pawn Structure: Doubled, Isolated & Passed Pawns
  for (let c = 0; c < 8; c++) {
    if (wPawnsPerFile[c] > 1) {
      const pen = (wPawnsPerFile[c] - 1) * 18;
      mgWhite -= pen; egWhite -= pen + 6;
    }
    if (bPawnsPerFile[c] > 1) {
      const pen = (bPawnsPerFile[c] - 1) * 18;
      mgBlack -= pen; egBlack -= pen + 6;
    }

    if (wPawnsPerFile[c] > 0) {
      const leftW = c > 0 ? wPawnsPerFile[c - 1] : 0;
      const rightW = c < 7 ? wPawnsPerFile[c + 1] : 0;
      if (leftW === 0 && rightW === 0) {
        mgWhite -= 15; egWhite -= 20;
      }
      const minR = wPawnMinRank[c];
      const blockedLeft = c > 0 && bPawnMaxRank[c - 1] >= minR;
      const blockedCenter = bPawnMaxRank[c] >= minR;
      const blockedRight = c < 7 && bPawnMaxRank[c + 1] >= minR;
      if (!blockedLeft && !blockedCenter && !blockedRight) {
        const rankAdv = 7 - minR;
        const bonus = rankAdv * rankAdv * 3 + 12;
        mgWhite += bonus * 0.6;
        egWhite += bonus * 1.35;
      }
    }

    if (bPawnsPerFile[c] > 0) {
      const leftB = c > 0 ? bPawnsPerFile[c - 1] : 0;
      const rightB = c < 7 ? bPawnsPerFile[c + 1] : 0;
      if (leftB === 0 && rightB === 0) {
        mgBlack -= 15; egBlack -= 20;
      }
      const maxR = bPawnMaxRank[c];
      const blockedLeft = c > 0 && wPawnMinRank[c - 1] <= maxR;
      const blockedCenter = wPawnMinRank[c] <= maxR;
      const blockedRight = c < 7 && wPawnMinRank[c + 1] <= maxR;
      if (!blockedLeft && !blockedCenter && !blockedRight) {
        const rankAdv = maxR;
        const bonus = rankAdv * rankAdv * 3 + 12;
        mgBlack += bonus * 0.6;
        egBlack += bonus * 1.35;
      }
    }
  }

  // Rooks on Open / Semi-Open Files & 7th Rank
  wRooks.forEach(([r, c]) => {
    if (wPawnsPerFile[c] === 0) {
      const bonus = bPawnsPerFile[c] === 0 ? 24 : 12;
      mgWhite += bonus; egWhite += bonus;
    }
    if (r === 1) { mgWhite += 20; egWhite += 28; }
  });
  bRooks.forEach(([r, c]) => {
    if (bPawnsPerFile[c] === 0) {
      const bonus = wPawnsPerFile[c] === 0 ? 24 : 12;
      mgBlack += bonus; egBlack += bonus;
    }
    if (r === 6) { mgBlack += 20; egBlack += 28; }
  });

  // King Pawn Shield
  if (wKingPos) {
    const [kr, kc] = wKingPos;
    if (kr >= 6) {
      for (let dc = -1; dc <= 1; dc++) {
        const fc = kc + dc;
        if (fc >= 0 && fc < 8 && b[kr - 1] && b[kr - 1][fc] && b[kr - 1][fc].type === "p" && b[kr - 1][fc].color === "w") {
          mgWhite += 12;
        }
      }
    }
  }
  if (bKingPos) {
    const [kr, kc] = bKingPos;
    if (kr <= 1) {
      for (let dc = -1; dc <= 1; dc++) {
        const fc = kc + dc;
        if (fc >= 0 && fc < 8 && b[kr + 1] && b[kr + 1][fc] && b[kr + 1][fc].type === "p" && b[kr + 1][fc].color === "b") {
          mgBlack += 12;
        }
      }
    }
  }

  // Mikhail Tal / Aggressive style: reward pieces near enemy king
  if ((style === "tal" || style === "aggressive") && wKingPos && bKingPos) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || p.type === "p" || p.type === "k") continue;
        if (p.color === "w") {
          const dist = Math.abs(r - bKingPos[0]) + Math.abs(c - bKingPos[1]);
          if (dist <= 4) mgWhite += (5 - dist) * 5;
        } else {
          const dist = Math.abs(r - wKingPos[0]) + Math.abs(c - wKingPos[1]);
          if (dist <= 4) mgBlack += (5 - dist) * 5;
        }
      }
    }
  }

  const clampedPhase = Math.min(24, phase);
  const mgScore = mgWhite - mgBlack;
  const egScore = egWhite - egBlack;
  return Math.round((mgScore * clampedPhase + egScore * (24 - clampedPhase)) / 24);
}

// Transposition Table & Move Ordering
const TT = new Map();
const TT_MAX_SIZE = 45000;
const KILLER_MOVES = Array.from({ length: 16 }, () => [null, null]);

function orderMoves(chessInst, moves, ttBestSan = null, ply = 0) {
  return moves.sort((a, b) => {
    if (ttBestSan) {
      if (a.san === ttBestSan) return -1;
      if (b.san === ttBestSan) return 1;
    }
    let scoreA = 0, scoreB = 0;
    if (a.captured) scoreA += 1000 + PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece];
    if (b.captured) scoreB += 1000 + PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece];
    if (a.promotion) scoreA += 900;
    if (b.promotion) scoreB += 900;
    const killers = KILLER_MOVES[ply];
    if (killers) {
      if (a.san === killers[0]) scoreA += 450;
      else if (a.san === killers[1]) scoreA += 400;
      if (b.san === killers[0]) scoreB += 450;
      else if (b.san === killers[1]) scoreB += 400;
    }
    return scoreB - scoreA;
  });
}

function quiescence(chessInst, alpha, beta, maximizingWhite, qDepth, style) {
  const standPat = evaluateBoard(chessInst, style);
  if (qDepth <= 0 || chessInst.game_over()) return standPat;

  if (maximizingWhite) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    const moves = chessInst.moves({ verbose: true }).filter((m) => m.captured || m.promotion);
    orderMoves(chessInst, moves);
    for (let i = 0; i < moves.length; i++) {
      chessInst.move(moves[i]);
      const score = quiescence(chessInst, alpha, beta, false, qDepth - 1, style);
      chessInst.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
    const moves = chessInst.moves({ verbose: true }).filter((m) => m.captured || m.promotion);
    orderMoves(chessInst, moves);
    for (let i = 0; i < moves.length; i++) {
      chessInst.move(moves[i]);
      const score = quiescence(chessInst, alpha, beta, true, qDepth - 1, style);
      chessInst.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function minimax(chessInst, depth, alpha, beta, maximizingWhite, qDepth, style, ply = 0, extLeft = 1) {
  if (chessInst.game_over()) {
    if (chessInst.in_checkmate()) {
      return maximizingWhite ? -99999 + ply : 99999 - ply;
    }
    return 0;
  }

  if (depth === 0 && extLeft > 0 && chessInst.in_check()) {
    depth = 1;
    extLeft--;
  }

  if (depth <= 0) {
    return quiescence(chessInst, alpha, beta, maximizingWhite, qDepth, style);
  }

  const ttKey = chessInst.fen().split(" ").slice(0, 4).join(" ") + "|" + style;
  const origAlpha = alpha;
  const origBeta = beta;
  let ttBestSan = null;

  const cached = TT.get(ttKey);
  if (cached && cached.depth >= depth) {
    ttBestSan = cached.bestSan;
    if (cached.flag === 0) return cached.score;
    if (cached.flag === 1 && cached.score > alpha) alpha = cached.score;
    if (cached.flag === 2 && cached.score < beta) beta = cached.score;
    if (alpha >= beta) return cached.score;
  } else if (cached) {
    ttBestSan = cached.bestSan;
  }

  const moves = chessInst.moves({ verbose: true });
  if (!moves.length) return evaluateBoard(chessInst, style);
  orderMoves(chessInst, moves, ttBestSan, ply);

  let bestSan = moves[0].san;
  let bestEval = maximizingWhite ? -Infinity : Infinity;

  if (maximizingWhite) {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      chessInst.move(m);
      const ev = minimax(chessInst, depth - 1, alpha, beta, false, qDepth, style, ply + 1, extLeft);
      chessInst.undo();
      if (ev > bestEval) {
        bestEval = ev;
        bestSan = m.san;
      }
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) {
        if (!m.captured && KILLER_MOVES[ply]) {
          KILLER_MOVES[ply][1] = KILLER_MOVES[ply][0];
          KILLER_MOVES[ply][0] = m.san;
        }
        break;
      }
    }
  } else {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      chessInst.move(m);
      const ev = minimax(chessInst, depth - 1, alpha, beta, true, qDepth, style, ply + 1, extLeft);
      chessInst.undo();
      if (ev < bestEval) {
        bestEval = ev;
        bestSan = m.san;
      }
      if (ev < beta) beta = ev;
      if (beta <= alpha) {
        if (!m.captured && KILLER_MOVES[ply]) {
          KILLER_MOVES[ply][1] = KILLER_MOVES[ply][0];
          KILLER_MOVES[ply][0] = m.san;
        }
        break;
      }
    }
  }

  if (TT.size > TT_MAX_SIZE) TT.clear();
  let flag = 0;
  if (bestEval <= origAlpha) flag = 2;
  else if (bestEval >= origBeta) flag = 1;
  TT.set(ttKey, { depth, score: bestEval, flag, bestSan });

  return bestEval;
}

function quickAnalyzePosition(chessInst, depth = 2) {
  const clone = new Chess(chessInst.fen());
  return minimax(clone, depth, -Infinity, Infinity, clone.turn() === "w", 2, "balanced", 0, 0);
}

function getEngineBestMoveInfo(chessInst, depth = 2) {
  const clone = new Chess(chessInst.fen());
  const moves = clone.moves({ verbose: true });
  if (!moves.length) {
    const ev = evaluateBoard(clone);
    return { san: null, from: null, to: null, evalWhite: ev, secondEvalWhite: ev };
  }
  const isWhite = clone.turn() === "w";
  let bestMove = moves[0];
  let bestScore = isWhite ? -Infinity : Infinity;
  let secondScore = isWhite ? -Infinity : Infinity;
  orderMoves(clone, moves);

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    clone.move(m);
    const sc = minimax(clone, depth - 1, -Infinity, Infinity, !isWhite, 2, "balanced", 1, 0);
    clone.undo();
    if (isWhite) {
      if (sc > bestScore) {
        secondScore = bestScore;
        bestScore = sc;
        bestMove = m;
      } else if (sc > secondScore) {
        secondScore = sc;
      }
    } else {
      if (sc < bestScore) {
        secondScore = bestScore;
        bestScore = sc;
        bestMove = m;
      } else if (sc < secondScore) {
        secondScore = sc;
      }
    }
  }
  if (!Number.isFinite(secondScore)) secondScore = bestScore;
  return { san: bestMove.san, from: bestMove.from, to: bestMove.to, evalWhite: bestScore, secondEvalWhite: secondScore };
}

function makeAIMove() {
  if (!game || !gameStarted || game.game_over()) return;
  const aiColor = game.turn();
  const isWhite = aiColor === "w";
  const tier = TIERS[activeTierKey] || TIERS.intermediate;
  const depth = tier.depth || activeDepth || 3;
  const qDepth = tier.qDepth || 3;
  const style = (currentOpponent && currentOpponent.style) || "balanced";
  const noise = (currentOpponent && typeof currentOpponent.noise === "number") ? currentOpponent.noise : 25;

  let chosenMove = getBookMove(game, style);

  if (!chosenMove) {
    const searchGame = new Chess(game.fen());
    const moves = searchGame.moves({ verbose: true });
    if (!moves.length) return;
    orderMoves(searchGame, moves);

    const scoredMoves = [];
    let alpha = -Infinity;
    let beta = Infinity;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      searchGame.move(m);
      const rawScore = minimax(searchGame, depth - 1, alpha, beta, !isWhite, qDepth, style, 1, 1);
      searchGame.undo();

      const perspectiveScore = isWhite ? rawScore : -rawScore;
      scoredMoves.push({ move: m, score: perspectiveScore });

      if (noise === 0) {
        if (isWhite && rawScore > alpha) alpha = rawScore;
        if (!isWhite && rawScore < beta) beta = rawScore;
      }
    }

    scoredMoves.sort((a, b) => b.score - a.score);

    if (noise <= 2 || scoredMoves.length === 1) {
      chosenMove = scoredMoves[0].move;
    } else {
      const topScore = scoredMoves[0].score;
      const viable = noise > 150
        ? scoredMoves.slice(0, 6)
        : scoredMoves.filter((s) => topScore - s.score <= Math.max(90, noise * 2.2));
      const pool = viable.length ? viable : [scoredMoves[0]];

      let sumW = 0;
      const weights = pool.map((item) => {
        const diff = Math.max(0, topScore - item.score);
        const w = Math.exp(-diff / Math.max(12, noise));
        sumW += w;
        return w;
      });

      let r = Math.random() * sumW;
      chosenMove = pool[0].move;
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          chosenMove = pool[i].move;
          break;
        }
      }
    }
  }

  const fenBefore = game.fen();
  const executed = game.move({
    from: chosenMove.from,
    to: chosenMove.to,
    promotion: chosenMove.promotion || "q"
  });

  if (!executed) return;

  lastMoveSquares = [executed.from, executed.to];
  recordAndAnalyzeMove(fenBefore, executed, false);
  renderBoard();
  afterMoveEffects(executed, aiColor);
  updatePlayerBars(false);
  updateStatus();

  if (!game.game_over()) {
    applyClockIncrement(aiColor);
    processTurnAfterOpponentMove();
  }
}

// =========================================================================
// 3. MATCH LIFECYCLE, STATUS & MOVE HISTORY UNDER
// =========================================================================
function clearAllTimers() {
  if (swapTimer) { clearTimeout(swapTimer); swapTimer = null; }
  if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
  if (unlockTimeout) { clearTimeout(unlockTimeout); unlockTimeout = null; }
  if (endGameTimeout) { clearTimeout(endGameTimeout); endGameTimeout = null; }
  matchRatingProcessed = false;
  queuedPremove = null;
  pendingPremove = null;
  premoveGateActive = false;
  stopMatchClock();
  dismissMovePopup();
}

function resetWorkspacePanels() {
  document.getElementById("review-panel").style.display = "none";
  document.getElementById("explorer-panel").style.display = "none";
  document.getElementById("coach-panel").style.display = "none";
  document.getElementById("quiz-panel").style.display = "block";
  document.getElementById("bank-panel").style.display = "block";
  setBankLocked(false);
  document.getElementById("review-btn").style.display = "none";
  document.getElementById("eval-toggle-btn").style.display = "none";
  evalBarVisible = false;
  updateEvalBar(0);
}

function startAiMatch(tierKey, opp, skipBankPick = false) {
  if (selectingForCoach) {
    selectingForCoach = false;
    pendingCoachTierKey = tierKey;
    pendingCoachOpponent = opp;
    document.getElementById("difficulty-modal").classList.remove("active");
    openCoachOpeningPicker(opp);
    return;
  }
  if (!skipBankPick) {
    document.getElementById("difficulty-modal").classList.remove("active");
    openStudySetPicker({
      title: "Choose CSV Question Bank",
      subtitle: `Pick a CSV study set before playing ${opp.name}:`,
      onSelect: () => startAiMatch(tierKey, opp, true)
    });
    return;
  }
  if (typeof Chess === "undefined") {
    alert("Chess engine is still loading, please try again in a moment.");
    return;
  }
  closeOnlineSocket(false);
  clearAllTimers();
  showGameView();
  setActiveNav("nav-play-btn");
  document.getElementById("difficulty-modal").classList.remove("active");

  activeTierKey = tierKey;
  const tier = TIERS[tierKey] || TIERS.intermediate;
  activeDepth = tier.depth;
  currentOpponent = opp;
  lastOpponentName = opp.name;

  gameMode = "ai";
  playerColor = Math.random() < 0.5 ? "w" : "b";
  boardFlipped = false;
  game = new Chess();
  gameStarted = true;
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  lastMoveSquares = [];
  fallenKingSq = null;
  frozenSquare = null;
  gameMoveRecords = [];
  reviewBestArrow = null;
  streak = 0;

  resetWorkspacePanels();
  setBankLocked(false);
  updateStreakDisplay();
  clearAnnotations();

  document.getElementById("flip-btn").style.display = "inline-flex";
  document.getElementById("resign-btn").style.display = "inline-flex";
  document.getElementById("side-label").textContent = `You play as ${playerColor === "w" ? "White" : "Black"} vs ${opp.name}`;

  initMatchClock(selectedTimeControlKey);
  renderBoard();
  updateStatus();

  if (playerColor === "b") {
    setBadge(`${opp.name} is thinking...`, true);
    updatePlayerBars(true);
    aiTimeout = setTimeout(makeAIMove, 450);
  } else {
    askQuestion();
  }
}

function startPvpMatch() {
  if (typeof Chess === "undefined") {
    alert("Chess engine is still loading, please try again in a moment.");
    return;
  }
  closeOnlineSocket(false);
  clearAllTimers();
  showGameView();
  setActiveNav("nav-local-btn");

  gameMode = "pvp";
  playerColor = "w";
  currentOpponent = null;
  boardFlipped = false;
  game = new Chess();
  gameStarted = true;
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  lastMoveSquares = [];
  fallenKingSq = null;
  frozenSquare = null;
  gameMoveRecords = [];
  reviewBestArrow = null;
  pvpStreaks = { w: 0, b: 0 };

  resetWorkspacePanels();
  setBankLocked(false);
  updateStreakDisplay();
  clearAnnotations();

  document.getElementById("flip-btn").style.display = "inline-flex";
  document.getElementById("resign-btn").style.display = "inline-flex";
  document.getElementById("side-label").textContent = "Local 1v1 • Pass & Play";

  initMatchClock(selectedTimeControlKey);
  renderBoard();
  updatePlayerBars(false);
  updateStatus();
  askQuestion();
}

function setBadge(text, locked = false) {
  const badge = document.getElementById("badge");
  if (!badge) return;
  badge.textContent = text;
  badge.className = "badge" + (locked ? " locked" : "");
}

function updateHistoryPanel() {
  const pill = document.getElementById("opening-pill");
  const list = document.getElementById("history-list");
  if (!pill || !list) return;

  if (!game) {
    pill.textContent = "📖 Opening: make your first move";
    list.innerHTML = `<div style="color:#64748b; padding:6px;">No moves yet.</div>`;
    return;
  }

  const hist = gameMode === "review"
    ? gameMoveRecords.map((r) => r.san)
    : game.history();

  const openingText = detectOpeningName(hist);
  pill.textContent = openingText
    ? `📖 ${openingText}`
    : hist.length === 0
      ? "📖 Opening: make your first move"
      : "📖 Middlegame / Custom Line";

  if (!hist.length) {
    list.innerHTML = `<div style="color:#64748b; padding:6px;">No moves yet.</div>`;
    return;
  }

  list.innerHTML = "";

  for (let i = 0; i < hist.length; i += 2) {
    const row = document.createElement("div");
    row.className = "hrow";

    const numEl = document.createElement("span");
    numEl.className = "hn";
    numEl.textContent = `${Math.floor(i / 2) + 1}.`;
    row.appendChild(numEl);

    [0, 1].forEach((offset) => {
      const plyIdx = i + offset;
      const cell = document.createElement("span");
      if (plyIdx < hist.length) {
        const san = hist[plyIdx];
        const rec = gameMoveRecords[plyIdx];
        const isCap = san.includes("x");
        const isCur = gameMode === "review"
          ? reviewPlyIndex === plyIdx + 1
          : plyIdx === hist.length - 1;

        cell.className = `hm${isCap ? " cap" : ""}${isCur ? " cur" : ""}${gameMode === "review" ? " clickable" : ""}`;
        const labelSpan = document.createElement("span");
        labelSpan.textContent = san;
        cell.appendChild(labelSpan);

        if (rec && ["Brilliant", "Great", "Best", "Book", "Inaccuracy", "Mistake", "Blunder"].includes(rec.classification)) {
          const tag = document.createElement("span");
          tag.className = `mtag mtag-${rec.classification}`;
          const sym = {
            Brilliant: "!!",
            Great: "!",
            Best: "★",
            Book: "📖",
            Inaccuracy: "?!",
            Mistake: "?",
            Blunder: "??"
          }[rec.classification];
          tag.textContent = sym;
          cell.appendChild(tag);
        }

        if (gameMode === "review") {
          cell.addEventListener("click", () => goToReviewPly(plyIdx + 1));
        }
      }
      row.appendChild(cell);
    });

    list.appendChild(row);
  }

  if (gameMode !== "review") {
    list.scrollTop = list.scrollHeight;
  }
}

function updateStatus() {
  if (!game) return;
  const statusEl = document.getElementById("status");
  const turnName = game.turn() === "w" ? "White" : "Black";

  if (game.in_checkmate()) {
    const winner = game.turn() === "w" ? "Black" : "White";
    statusEl.textContent = `Checkmate! ${winner} wins!`;
    handleMatchFinished(`${winner} wins by Checkmate!`, winner);
    return;
  }
  if (game.in_stalemate()) {
    statusEl.textContent = "Draw by Stalemate!";
    handleMatchFinished("Game drawn by Stalemate.", "Draw");
    return;
  }
  if (game.in_threefold_repetition()) {
    statusEl.textContent = "Draw by Threefold Repetition!";
    handleMatchFinished("Game drawn by Repetition.", "Draw");
    return;
  }
  if (game.insufficient_material()) {
    statusEl.textContent = "Draw by Insufficient Material!";
    handleMatchFinished("Game drawn by Insufficient Material.", "Draw");
    return;
  }
  if (game.in_draw()) {
    statusEl.textContent = "Game Drawn!";
    handleMatchFinished("Game ended in a Draw.", "Draw");
    return;
  }

  statusEl.textContent = `${turnName} to move${game.in_check() ? " — CHECK!" : ""}`;
  updatePlayerBars(false);
}

function handleMatchFinished(summaryText, winnerSide, options = {}) {
  if (!gameStarted || matchRatingProcessed) return;
  matchRatingProcessed = true;
  gameStarted = false;
  canMove = false;
  setBankLocked(false);
  setBadge("Match Complete", false);
  updatePlayerBars(false);

  const isAborted = Boolean(options && options.aborted);
  const isRatedMode = !isAborted && (gameMode === "online" || gameMode === "ai");
  let postMatchMetaHtml = "";

  if (isRatedMode) {
    if (currentAccount) {
      normalizeAccountProfile(currentAccount);
      const mySideName = playerColor === "w" ? "White" : "Black";
      let resultType = "draw";
      if (winnerSide === mySideName) resultType = "win";
      else if (winnerSide === "White" || winnerSide === "Black") resultType = "loss";
      const didWin = resultType === "win";

      let delta = 0;
      let modeEloLabel = "";
      if (gameMode === "online") {
        const oldOnline = Number(currentAccount.onlineElo) || 400;
        const rawOppOnline = currentOpponent && currentOpponent.onlineElo !== undefined
          ? currentOpponent.onlineElo
          : (currentOpponent && currentOpponent.elo);
        const oppElo = parseOpponentOnlineElo(rawOppOnline);
        delta = calculateArcadeEloDelta(oldOnline, oppElo, resultType, "online");
        currentAccount.onlineElo = Math.max(100, oldOnline + delta);
        currentAccount.online = currentAccount.onlineElo;
        syncOneWayEloFloor(currentAccount);
        if (typeof commitLiveAccountElo === "function") commitLiveAccountElo();
        modeEloLabel = `Online Elo: ${currentAccount.onlineElo}`;
      } else {
        const oldBots = Number(currentAccount.botsElo) || 400;
        const isTemeskin = Boolean(currentOpponent && (currentOpponent.isBoss || currentOpponent.name === "Temeskin"));
        const botElo = isTemeskin
          ? 3200
          : ((currentOpponent && Number.isFinite(Number(currentOpponent.elo))) ? Number(currentOpponent.elo) : 400);
        delta = calculateArcadeEloDelta(oldBots, botElo, resultType, "bots");
        currentAccount.botsElo = Math.max(100, oldBots + delta);
        currentAccount.bots = currentAccount.botsElo;
        modeEloLabel = `Bots Elo: ${currentAccount.botsElo}`;
      }

      const oppTitleCode = getOpponentTitleCode(currentOpponent);
      const newlyUnlocked = evaluateTitleUnlocks(currentAccount, oppTitleCode, didWin);
      updateAccountUI();

      const deltaStr = delta >= 0 ? `+${delta}` : `${delta}`;
      const newCombined = getCombinedElo(currentAccount);
      postMatchMetaHtml = `<div style="margin-top:6px; font-size:13px; font-weight:700;">${deltaStr} Elo (${modeEloLabel}) • Combined Elo: ${newCombined}</div>`;

      if (newlyUnlocked.length > 0) {
        const unlockedText = newlyUnlocked
          .map((code) => `${code} (${(CHESS_TITLES[code] && CHESS_TITLES[code].name) || code})`)
          .join(", ");
        postMatchMetaHtml += `<div style="margin-top:8px; padding:7px 10px; border-radius:8px; background:rgba(251, 191, 36, 0.22); border:1px solid rgba(251, 191, 36, 0.65); color:#fde68a; font-size:12.5px; font-weight:900;">🏆 New Title Unlocked: ${escapeHtml(unlockedText)}!</div>`;
      }
    } else {
      postMatchMetaHtml = `<div style="margin-top:6px; font-size:12.5px; font-weight:700; opacity:0.9;">Unrated Guest Match (Sign in to save Elo &amp; Titles)</div>`;
    }
  } else {
    postMatchMetaHtml = `<div style="margin-top:6px; font-size:12.5px; font-weight:700; opacity:0.9;">Unrated Practice Match</div>`;
  }

  document.getElementById("review-btn").style.display = "inline-flex";
  document.getElementById("eval-toggle-btn").style.display = "inline-flex";
  document.getElementById("resign-btn").style.display = "none";

  // Show Post-Game Workspace Card directly in the right panel without covering the board
  const quizBox = document.getElementById("quiz-box");
  const qText = document.getElementById("q-text");
  const qOpts = document.getElementById("q-options");
  const fb = document.getElementById("feedback");
  document.getElementById("countdown-bar").style.display = "none";
  quizBox.style.display = "block";
  qText.textContent = summaryText;
  fb.textContent = "";
  qOpts.innerHTML = "";

  const revActionBtn = document.createElement("button");
  revActionBtn.type = "button";
  revActionBtn.className = "btn-3d emerald";
  revActionBtn.style.width = "100%";
  revActionBtn.style.marginBottom = "8px";
  revActionBtn.textContent = "🔍 Review Game & Accuracy";
  revActionBtn.addEventListener("click", enterGameReview);

  const newMatchBtn = document.createElement("button");
  newMatchBtn.type = "button";
  newMatchBtn.className = "action-btn";
  newMatchBtn.style.margin = "0";
  newMatchBtn.textContent = "🎮 Start New Match";
  newMatchBtn.addEventListener("click", () => {
    document.getElementById("reset-btn").click();
  });

  qOpts.append(revActionBtn, newMatchBtn);

  if (gameMode === "online") {
    closeOnlineSocket(false);
  }

  fb.innerHTML = postMatchMetaHtml;

  const banner = document.getElementById("modal-result-banner");
  banner.style.display = "block";
  banner.innerHTML = `<div>${escapeHtml(summaryText)}</div>${postMatchMetaHtml}`;
  banner.className = "result-banner";
  if (winnerSide === "Draw" || isAborted) {
    banner.classList.add("neutral");
  } else if (
    (gameMode === "ai" || gameMode === "online" || gameMode === "coach") &&
    ((winnerSide === "White" && playerColor === "b") || (winnerSide === "Black" && playerColor === "w"))
  ) {
    banner.classList.add("loss");
  }
  document.getElementById("modal-review-btn").style.display = "inline-flex";
}

// =========================================================================
// 4. POST-GAME REVIEW ENGINE
// =========================================================================
function computeSideAccuracy(color) {
  const sideMoves = gameMoveRecords.filter((r) => r.color === color);
  if (!sideMoves.length) return 100;
  const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
  let sumAcc = 0;

  sideMoves.forEach((m) => {
    const sign = color === "w" ? 1 : -1;
    const wBefore = winPct(m.evalBefore * sign);
    const wAfter = winPct(m.evalAfter * sign);
    const delta = Math.max(0, wBefore - wAfter);
    let acc = 103.1668 * Math.exp(-0.04354 * delta) - 3.1669;
    if (m.classification === "Book" || m.classification === "Best" || m.classification === "Brilliant") {
      acc = Math.max(acc, 96);
    }
    sumAcc += Math.max(0, Math.min(100, acc));
  });

  return Math.round(sumAcc / sideMoves.length);
}

function enterGameReview() {
  if (!gameMoveRecords.length) return;
  stopMatchClock();
  document.getElementById("difficulty-modal").classList.remove("active");
  gameMode = "review";
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  clearAnnotations();

  evalBarVisible = true;

  document.getElementById("quiz-panel").style.display = "none";
  document.getElementById("explorer-panel").style.display = "none";
  document.getElementById("coach-panel").style.display = "none";
  document.getElementById("review-panel").style.display = "block";

  document.getElementById("rev-acc-w").textContent = `${computeSideAccuracy("w")}%`;
  document.getElementById("rev-acc-b").textContent = `${computeSideAccuracy("b")}%`;

  const counts = { Brilliant: 0, Great: 0, Best: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 };
  gameMoveRecords.forEach((r) => {
    if (counts[r.classification] !== undefined) counts[r.classification]++;
  });

  const tallyEl = document.getElementById("rev-tally");
  tallyEl.innerHTML = "";
  const colors = {
    Brilliant: "#22d3ee",
    Great: "#60a5fa",
    Best: "#4ade80",
    Inaccuracy: "#facc15",
    Mistake: "#fb923c",
    Blunder: "#f87171"
  };
  Object.entries(counts).forEach(([label, count]) => {
    const pill = document.createElement("span");
    pill.className = "tally-pill";
    pill.style.color = colors[label];
    pill.textContent = `${label}: ${count}`;
    tallyEl.appendChild(pill);
  });

  goToReviewPly(0);
}

function exitGameReview() {
  gameMode = "postgame";
  document.getElementById("review-panel").style.display = "none";
  document.getElementById("quiz-panel").style.display = "block";
  reviewBestArrow = null;
  if (gameMoveRecords.length) {
    const last = gameMoveRecords[gameMoveRecords.length - 1];
    game.load(last.fenAfter);
    lastMoveSquares = [last.from, last.to];
    updateEvalBar(last.evalAfter);
  }
  renderBoard();
}

function goToReviewPly(plyIdx) {
  const clamped = Math.max(0, Math.min(gameMoveRecords.length, plyIdx));
  reviewPlyIndex = clamped;

  if (clamped === 0) {
    game.reset();
    lastMoveSquares = [];
    reviewBestArrow = null;
    updateEvalBar(15);
    document.getElementById("rev-move-title").textContent = "Starting Position";
    const b = document.getElementById("rev-move-badge");
    b.className = "mtag mtag-Book";
    b.textContent = "Start";
    document.getElementById("rev-move-desc").textContent = "Use Next ▶ or the Right Arrow key to step through every move.";
    document.getElementById("rev-best-line").textContent = "";
  } else {
    const rec = gameMoveRecords[clamped - 1];
    game.load(rec.fenAfter);
    lastMoveSquares = [rec.from, rec.to];
    updateEvalBar(rec.evalAfter);

    const moveNum = Math.ceil(rec.ply / 2);
    const sidePrefix = rec.color === "w" ? `${moveNum}.` : `${moveNum}...`;
    document.getElementById("rev-move-title").textContent = `${sidePrefix} ${rec.san}`;

    const b = document.getElementById("rev-move-badge");
    b.className = `mtag mtag-${rec.classification}`;
    b.textContent = rec.classification;
    document.getElementById("rev-move-desc").textContent = rec.comment;

    if (rec.bestSan && rec.bestSan !== rec.san && ["Inaccuracy", "Mistake", "Blunder"].includes(rec.classification)) {
      reviewBestArrow = { from: rec.bestFrom, to: rec.bestTo };
      document.getElementById("rev-best-line").textContent = `Best Engine Move: ${rec.bestSan} (shown in green)`;
    } else {
      reviewBestArrow = null;
      document.getElementById("rev-best-line").textContent = "";
    }
  }

  renderBoard();
}

document.getElementById("review-btn").addEventListener("click", enterGameReview);
document.getElementById("modal-review-btn").addEventListener("click", enterGameReview);
document.getElementById("exit-review-btn").addEventListener("click", exitGameReview);
document.getElementById("rev-first-btn").addEventListener("click", () => goToReviewPly(0));
document.getElementById("rev-prev-btn").addEventListener("click", () => goToReviewPly(reviewPlyIndex - 1));
document.getElementById("rev-next-btn").addEventListener("click", () => goToReviewPly(reviewPlyIndex + 1));
document.getElementById("rev-last-btn").addEventListener("click", () => goToReviewPly(gameMoveRecords.length));

document.addEventListener("keydown", (e) => {
  if (gameMode !== "review") return;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    goToReviewPly(reviewPlyIndex - 1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    goToReviewPly(reviewPlyIndex + 1);
  }
});

// =========================================================================
// 5. INTERACTIVE OPENING EXPLORER (200 Courses: 100 White + 100 Black)
// =========================================================================
let explorerSideTab = "w";
let activeExplorerCourse = null;
let explorerPlyIndex = 0;
let explorerQuestionAnswered = false;
let masteredCourses = new Set();

try {
  const savedMastered = JSON.parse(localStorage.getItem(EXPLORER_MASTERED_KEY) || "[]");
  if (Array.isArray(savedMastered)) masteredCourses = new Set(savedMastered);
} catch (e) {}

function saveMasteredCourses() {
  try {
    localStorage.setItem(EXPLORER_MASTERED_KEY, JSON.stringify([...masteredCourses]));
  } catch (e) {}
}

function categorizeOpening(eco, name) {
  if (/Sicilian/.test(name) || /^B[2-9]/.test(eco)) return "Sicilian";
  if (/French|Caro-Kann/.test(name) || /^C[01]|^B1/.test(eco)) return "French & Caro-Kann";
  if (/Ruy Lopez|Italian|Scotch|Petrov|King's Gambit|Vienna|Four Knights|Philidor|Giuoco|Evans|Two Knights/.test(name) || /^C[2-9]/.test(eco)) return "Open Games";
  if (/Queen's Gambit|Slav|London|Colle|Catalan|Tarrasch|Albin|Chigorin/.test(name) || /^D[0-6]/.test(eco)) return "Queen's Gambit";
  if (/Indian|Grünfeld|Nimzo|Benoni|Benko|Dutch|Bogo/.test(name) || /^E|^D[7-9]|^A[5-9]/.test(eco)) return "Indian Defenses";
  return "Flank & Gambits";
}

function buildStepQuestionAndExplanation(san, moveNum, color, openingName) {
  const sideLabel = color === "w" ? "White" : "Black";
  const fullMoveLabel = color === "w" ? `${moveNum}. ${san}` : `${moveNum}...${san}`;
  const destSq = san.replace(/[+#?!]/g, "").slice(-2);

  let prompt = `In the ${openingName}, what is ${sideLabel}'s primary strategic goal on move ${moveNum}?`;
  let correct = `Play ${san} to strengthen central control and piece coordination`;
  let distractors = [
    "Push flank pawns early while leaving the king uncastled in the center",
    "Trade off all active minor pieces without developing the back rank",
    "Retreat developed pieces to passively defend the second rank"
  ];
  let why = `${fullMoveLabel} is key theory in the ${openingName}, fighting for vital central squares and preparing harmonious piece development.`;

  if (san.includes("+") || san.includes("#")) {
    prompt = `What forcing tactical resource does ${sideLabel} unleash on move ${moveNum} in the ${openingName}?`;
    correct = `Deliver check with ${san} to seize tempo and disrupt the opponent's coordination`;
    distractors = [
      "Castle passively and surrender the initiative to the opponent",
      "Retreat a developed piece back to its starting square",
      "Push an edge pawn to avoid any central confrontation"
    ];
    why = `${fullMoveLabel} delivers a forcing check, seizing the initiative and forcing the opponent to react immediately.`;
  } else if (san === "e4" || san === "d4" || san === "c4") {
    prompt = `How does ${sideLabel} immediately stake a claim in the center on move ${moveNum}?`;
    correct = `Advance ${san} to control key central squares and open lines for pieces`;
    distractors = [
      "Fianchetto both rooks before moving any central pawns",
      "Develop the queen on move 1 to threaten early checks",
      "Keep all pawns on their starting squares for maximum flexibility"
    ];
    why = `${fullMoveLabel} claims central territory immediately and opens diagonals for the bishop and queen.`;
  } else if (san === "e5" || san === "d5" || san === "c5") {
    prompt = `How should ${sideLabel} challenge White's central presence in the ${openingName}?`;
    correct = `Strike back in the center with ${san} to claim equal space`;
    distractors = [
      "Allow White an unchallenged pawn duo on e4 and d4",
      "Move the corner rook pawns to restrict White's bishops",
      "Block the center with the king's knight on e7"
    ];
    why = `${fullMoveLabel} directly contests central influence and prevents White from building an unopposed center.`;
  } else if (san === "O-O") {
    prompt = `Why is kingside castling (${fullMoveLabel}) crucial at this moment in the ${openingName}?`;
    correct = "Tuck the king to safety and activate the rook toward the center";
    distractors = [
      "Force an immediate queen trade on the d-file",
      "Prepare a premature h-pawn storm on the same wing",
      "Prevent the opponent from developing their dark-squared bishop"
    ];
    why = `${fullMoveLabel} safeguards the king behind a solid pawn shield while connecting the rooks.`;
  } else if (san === "O-O-O") {
    prompt = `What sharp strategic plan does queenside castling (${fullMoveLabel}) launch?`;
    correct = "Bring the rook to the d-file and prepare an opposite-side kingside attack";
    distractors = [
      "Force a quiet endgame transition with symmetrical pawns",
      "Trap the opponent's queen on the a-file",
      "Eliminate all central pawn tension immediately"
    ];
    why = `${fullMoveLabel} centralizes the queen's rook on d1 and sets the stage for a fierce kingside pawn storm.`;
  } else if (san.startsWith("N")) {
    prompt = `Which knight maneuver best reinforces the position in the ${openingName}?`;
    correct = `Place the knight on ${destSq} to influence central squares and coordinate pieces`;
    distractors = [
      "Develop the knight to the rim where it controls half as many squares",
      "Move the same knight three times before developing the bishops",
      "Pin the opponent's rook before any pawns have moved"
    ];
    why = `${fullMoveLabel} posts the knight on ${destSq}, influencing central squares and preparing further development.`;
  } else if (san.startsWith("B")) {
    prompt = `Where does ${sideLabel}'s bishop exert maximum pressure in the ${openingName}?`;
    correct = `Develop the bishop to ${destSq} to control a key diagonal or apply a pin`;
    distractors = [
      "Lock the bishop behind its own pawn chain permanently",
      "Trade the bishop for an unmoved knight on move 3",
      "Keep the bishop on its home square until the endgame"
    ];
    why = `${fullMoveLabel} activates the bishop along an open diagonal onto ${destSq}, increasing pressure on the opponent's setup.`;
  } else if (san.includes("x")) {
    prompt = `How should ${sideLabel} resolve the central tension in the ${openingName}?`;
    correct = `Capture with ${san} to clarify the pawn structure and open lines`;
    distractors = [
      "Ignore the tension and leave a central piece undefended",
      "Retreat all minor pieces back to the first rank",
      "Push a flank pawn that weakens the king's shelter"
    ];
    why = `${fullMoveLabel} resolves the tension cleanly, opening lines for ${sideLabel}'s pieces and dictating the structure.`;
  } else if (san.startsWith("R") || san.startsWith("Q")) {
    prompt = `How do ${sideLabel}'s heavy pieces coordinate in this phase of the ${openingName}?`;
    correct = `Activate ${san} to support central breaks and control open lines`;
    distractors = [
      "Place the rook on a closed file blocked by its own pawns",
      "Expose the queen to tempo-gaining attacks by minor pieces",
      "Trade into a pawn-down endgame voluntarily"
    ];
    why = `${fullMoveLabel} brings heavy-piece pressure to bear on key central files and supports upcoming breaks.`;
  } else if (/^[a-h][36]$/.test(san)) {
    prompt = `What subtle prophylactic or fianchetto purpose does ${fullMoveLabel} serve in the ${openingName}?`;
    correct = `Play ${san} to control key outer squares or prepare a bishop fianchetto`;
    distractors = [
      "Weaken the back rank to invite an immediate enemy invasion",
      "Waste a tempo so the opponent can seize the entire center",
      "Block the queen's bishop from ever entering the game"
    ];
    why = `${fullMoveLabel} prepares a fianchetto diagonal or denies enemy pieces access to an important outpost.`;
  }

  return {
    san,
    color,
    prompt,
    correct,
    options: [correct, ...distractors],
    why
  };
}

// Build Unlimited Courses: All White + All Black openings from database
function generateUnlimitedCourses() {
  const validPool = OPENINGS_DB.filter((o) => o.moves.length >= 4);
  const courses = [];

  // Generate all possible White opening courses
  for (let i = 0; i < validPool.length; i++) {
    const base = validPool[i];
    const title = `${base.eco} — ${base.name}`;
    const maxPlies = Math.min(base.moves.length, 12);
    const movesSlice = base.moves.slice(0, maxPlies);
    const steps = movesSlice.map((san, idx) =>
      buildStepQuestionAndExplanation(
        san,
        Math.floor(idx / 2) + 1,
        idx % 2 === 0 ? "w" : "b",
        base.name
      )
    );
    courses.push({
      id: `W_${i}`,
      side: "w",
      eco: base.eco,
      title,
      category: categorizeOpening(base.eco, base.name),
      moves: movesSlice,
      steps
    });
  }

  // Generate all possible Black opening courses
  for (let i = 0; i < validPool.length; i++) {
    const base = validPool[i];
    const title = `${base.eco} — ${base.name}`;
    const maxPlies = Math.min(base.moves.length, 12);
    const movesSlice = base.moves.slice(0, maxPlies);
    const steps = movesSlice.map((san, idx) =>
      buildStepQuestionAndExplanation(
        san,
        Math.floor(idx / 2) + 1,
        idx % 2 === 0 ? "w" : "b",
        base.name
      )
    );
    courses.push({
      id: `B_${i}`,
      side: "b",
      eco: base.eco,
      title,
      category: categorizeOpening(base.eco, base.name),
      moves: movesSlice,
      steps
    });
  }

  return courses;
}

EXPLORER_COURSES = generateUnlimitedCourses();

function updateExplorerCounts() {
  const total = EXPLORER_COURSES.length;
  const whiteCount = EXPLORER_COURSES.filter((c) => c.side === "w").length;
  const blackCount = EXPLORER_COURSES.filter((c) => c.side === "b").length;

  const sub = document.getElementById("explorer-subtitle");
  if (sub) sub.textContent = `Explore ${total.toLocaleString()} opening courses — answer a question before every move!`;

  const wBtn = document.getElementById("exp-tab-w");
  if (wBtn) wBtn.textContent = `♔ White Repertoire (${whiteCount.toLocaleString()})`;

  const bBtn = document.getElementById("exp-tab-b");
  if (bBtn) bBtn.textContent = `♚ Black Repertoire (${blackCount.toLocaleString()})`;

  const searchInput = document.getElementById("exp-search-input");
  if (searchInput) searchInput.placeholder = `Search ${total.toLocaleString()} openings...`;
}

updateExplorerCounts();
const explorerModal = document.getElementById("explorer-modal");

function openExplorerModal() {
  renderExplorerCourseList();
  explorerModal.classList.add("active");
}

document.getElementById("close-explorer-modal-btn").addEventListener("click", () => {
  explorerModal.classList.remove("active");
});
explorerModal.addEventListener("click", (e) => {
  if (e.target === explorerModal) explorerModal.classList.remove("active");
});

document.getElementById("exp-tab-w").addEventListener("click", () => {
  explorerSideTab = "w";
  document.getElementById("exp-tab-w").classList.add("active");
  document.getElementById("exp-tab-b").classList.remove("active");
  renderExplorerCourseList();
});
document.getElementById("exp-tab-b").addEventListener("click", () => {
  explorerSideTab = "b";
  document.getElementById("exp-tab-b").classList.add("active");
  document.getElementById("exp-tab-w").classList.remove("active");
  renderExplorerCourseList();
});
document.getElementById("exp-cat-filter").addEventListener("change", renderExplorerCourseList);
document.getElementById("exp-search-input").addEventListener("input", renderExplorerCourseList);
document.getElementById("switch-course-btn").addEventListener("click", openExplorerModal);

function renderExplorerCourseList() {
  const cat = document.getElementById("exp-cat-filter").value;
  const query = document.getElementById("exp-search-input").value.trim().toLowerCase();
  const listEl = document.getElementById("exp-courses-list");

  if (listEl._lazyObserver) {
    listEl._lazyObserver.disconnect();
    listEl._lazyObserver = null;
  }
  listEl.innerHTML = "";

  const filtered = EXPLORER_COURSES.filter((c) => {
    if (c.side !== explorerSideTab) return false;
    if (cat !== "ALL" && c.category !== cat) return false;
    if (query && !c.title.toLowerCase().includes(query) && !c.moves.join(" ").toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  document.getElementById("exp-showing-count").textContent =
    `Showing ${filtered.length.toLocaleString()} ${explorerSideTab === "w" ? "White" : "Black"} courses`;

  const PAGE_SIZE = 30;
  let renderedCount = 0;

  const sentinel = document.createElement("div");
  sentinel.className = "lazy-load-sentinel";
  listEl.appendChild(sentinel);

  function appendNextBatch() {
    const nextSlice = filtered.slice(renderedCount, renderedCount + PAGE_SIZE);
    nextSlice.forEach((course) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "set-item-btn";
      btn.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${escapeHtml(course.title)}
          </div>
          <div style="font-size:12px; color:#94a3b8; margin-top:2px;">
            ${escapeHtml(course.moves.slice(0, 8).join(" "))}${course.moves.length > 8 ? " ..." : ""}
          </div>
        </div>
        <span class="set-item-tag">${course.category}</span>
      `;
      btn.addEventListener("click", () => startExplorerCourse(course));
      listEl.insertBefore(btn, sentinel);
    });
    renderedCount += nextSlice.length;

    if (renderedCount >= filtered.length) {
      if (listEl._lazyObserver) listEl._lazyObserver.disconnect();
      sentinel.remove();
    }
  }

  appendNextBatch();

  if (renderedCount < filtered.length) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        appendNextBatch();
      }
    }, { root: listEl, threshold: 0.1 });
    observer.observe(sentinel);
    listEl._lazyObserver = observer;
  }
}

function startExplorerCourse(course) {
  if (typeof Chess === "undefined") {
    alert("Chess engine is still loading, please try again in a moment.");
    return;
  }
  closeOnlineSocket(false);
  clearAllTimers();
  explorerModal.classList.remove("active");
  showGameView();
  setActiveNav("nav-explorer-btn");

  activeExplorerCourse = course;
  explorerPlyIndex = 0;
  explorerQuestionAnswered = false;

  gameMode = "explorer";
  playerColor = course.side;
  boardFlipped = false;
  game = new Chess();
  gameStarted = true;
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  lastMoveSquares = [];
  fallenKingSq = null;
  frozenSquare = null;
  gameMoveRecords = [];
  reviewBestArrow = null;

  resetWorkspacePanels();
  document.getElementById("quiz-panel").style.display = "none";
  document.getElementById("bank-panel").style.display = "none";
  document.getElementById("explorer-panel").style.display = "block";
  document.getElementById("flip-btn").style.display = "none";
  document.getElementById("resign-btn").style.display = "none";

  document.getElementById("exp-course-title").textContent = course.title;
  document.getElementById("side-label").textContent = `Opening Explorer • ${course.side === "w" ? "White" : "Black"} Repertoire`;

  clearAnnotations();
  renderBoard();
  updatePlayerBars(false);

  // If user is playing Black, auto-play White's first move so user is immediately prompted on Black's reply
  if (course.side === "b" && course.moves.length > 0) {
    const m = game.move(course.moves[0]);
    if (m) {
      lastMoveSquares = [m.from, m.to];
      explorerPlyIndex = 1;
      renderBoard();
    }
  }

  renderExplorerStep();
}

function renderExplorerStep() {
  const course = activeExplorerCourse;
  if (!course) return;

  const totalSteps = course.moves.length;
  const pct = Math.round((explorerPlyIndex / totalSteps) * 100);
  document.getElementById("exp-progress-fill").style.width = `${pct}%`;
  document.getElementById("exp-course-meta").textContent =
    `Playing as ${course.side === "w" ? "White" : "Black"} • Ply ${Math.min(explorerPlyIndex + 1, totalSteps)} of ${totalSteps}`;

  if (explorerPlyIndex >= totalSteps) {
    document.getElementById("exp-question-box").style.display = "none";
    document.getElementById("exp-explain-box").style.display = "block";
    document.getElementById("exp-opening-qa").style.display = "none";
    document.getElementById("exp-revealed-move").textContent = "🎉 Opening Completed!";
    document.getElementById("exp-why-text").textContent =
      `You completed all ${totalSteps} plies of ${course.title}. Pick another opening from the library or replay this line!`;
    const nextBtn = document.getElementById("exp-next-step-btn");
    nextBtn.textContent = "Browse Next Opening →";
    nextBtn.onclick = openExplorerModal;
    document.getElementById("status").textContent = "Opening Line Completed!";
    return;
  }

  const step = course.steps[explorerPlyIndex];
  const moveObj = game.move(step.san);
  if (moveObj) {
    lastMoveSquares = [moveObj.from, moveObj.to];
    drawnArrows = [{ from: moveObj.from, to: moveObj.to, fresh: true, fill: "#34d399", stroke: "#059669" }];
    renderBoard();
    playMoveSound(moveObj);
  }

  const moveNum = Math.floor(explorerPlyIndex / 2) + 1;
  const prefix = step.color === "w" ? `${moveNum}.` : `${moveNum}...`;
  document.getElementById("exp-question-box").style.display = "none";
  document.getElementById("exp-explain-box").style.display = "block";
  document.getElementById("exp-opening-qa").style.display = "none";
  document.getElementById("exp-revealed-move").textContent = `Move: ${prefix} ${step.san}`;
  document.getElementById("exp-why-text").textContent = step.why;
  document.getElementById("status").textContent = `Theory Move: ${prefix} ${step.san}`;

  const nextBtn = document.getElementById("exp-next-step-btn");
  nextBtn.textContent = "Next Move →";
  nextBtn.onclick = advanceExplorerStep;
}

function handleExplorerAnswer(btnEl, isCorrect, step) {
  if (explorerQuestionAnswered) return;
  const fb = document.getElementById("exp-q-feedback");

  if (!isCorrect) {
    btnEl.classList.add("wrong-highlight");
    btnEl.disabled = true;
    fb.style.color = "#fda4af";
    fb.textContent = "Not quite — think about central control & piece activity, and try again!";
    return;
  }

  explorerQuestionAnswered = true;
  btnEl.classList.add("correct-highlight");
  document.querySelectorAll("#exp-q-options .opt-btn").forEach((b) => (b.disabled = true));

  const moveObj = game.move(step.san);
  if (moveObj) {
    lastMoveSquares = [moveObj.from, moveObj.to];
    drawnArrows = [{ from: moveObj.from, to: moveObj.to, fresh: true, fill: "#34d399", stroke: "#059669" }];
    renderBoard();
    playMoveSound(moveObj);
  }

  const moveNum = Math.floor(explorerPlyIndex / 2) + 1;
  const prefix = step.color === "w" ? `${moveNum}.` : `${moveNum}...`;
  document.getElementById("exp-question-box").style.display = "none";
  document.getElementById("exp-explain-box").style.display = "block";
  document.getElementById("exp-opening-qa").style.display = "block";
  document.getElementById("exp-opening-q").textContent = step.prompt;
  document.getElementById("exp-opening-a").textContent = step.correct;
  document.getElementById("exp-revealed-move").textContent = `Move Revealed: ${prefix} ${step.san}`;
  document.getElementById("exp-why-text").textContent = step.why;
  document.getElementById("status").textContent = `Theory Move: ${prefix} ${step.san}`;

  const nextBtn = document.getElementById("exp-next-step-btn");
  nextBtn.textContent = "Next Move →";
  nextBtn.onclick = advanceExplorerStep;
}

function advanceExplorerStep() {
  const course = activeExplorerCourse;
  if (!course) return;
  clearAnnotations();
  explorerPlyIndex++;

  if (explorerPlyIndex < course.moves.length && game.turn() !== course.side) {
    const oppSan = course.moves[explorerPlyIndex];
    const oppMove = game.move(oppSan);
    if (oppMove) {
      lastMoveSquares = [oppMove.from, oppMove.to];
      playMoveSound(oppMove);
      explorerPlyIndex++;
    }
  }

  renderBoard();
  updatePlayerBars(false);
  renderExplorerStep();
}

// --- Play with Coach Mode ---
function openCoachSetupModal() {
  selectingForCoach = true;
  document.getElementById("modal-result-banner").style.display = "none";
  document.getElementById("modal-review-btn").style.display = "none";
  document.getElementById("modal-title").textContent = "Play with Coach";
  document.getElementById("modal-subtitle").textContent = "Choose a sparring bot tier first:";
  showMainModeMenu();
  document.getElementById("difficulty-modal").classList.add("active");
}

const coachOpeningModal = document.getElementById("coach-opening-modal");
function openCoachOpeningPicker(opp) {
  document.getElementById("coach-opp-subtitle").textContent = `Sparring against ${opp.name} — pick an opening line:`;
  renderCoachOpeningsList();
  coachOpeningModal.classList.add("active");
}

document.getElementById("coach-tab-w").addEventListener("click", () => {
  coachSideTab = "w";
  document.getElementById("coach-tab-w").classList.add("active");
  document.getElementById("coach-tab-b").classList.remove("active");
  renderCoachOpeningsList();
});
document.getElementById("coach-tab-b").addEventListener("click", () => {
  coachSideTab = "b";
  document.getElementById("coach-tab-b").classList.add("active");
  document.getElementById("coach-tab-w").classList.remove("active");
  renderCoachOpeningsList();
});
document.getElementById("coach-cat-filter").addEventListener("change", renderCoachOpeningsList);
document.getElementById("coach-search-input").addEventListener("input", renderCoachOpeningsList);
document.getElementById("coach-opening-back-btn").addEventListener("click", () => {
  coachOpeningModal.classList.remove("active");
  openCoachSetupModal();
});
document.getElementById("close-coach-opening-btn").addEventListener("click", () => {
  coachOpeningModal.classList.remove("active");
});

function renderCoachOpeningsList() {
  const cat = document.getElementById("coach-cat-filter").value;
  const query = document.getElementById("coach-search-input").value.trim().toLowerCase();
  const listEl = document.getElementById("coach-openings-list");
  listEl.innerHTML = "";

  const filtered = EXPLORER_COURSES.filter((c) => {
    if (c.side !== coachSideTab) return false;
    if (cat !== "ALL" && c.category !== cat) return false;
    if (query && !c.title.toLowerCase().includes(query) && !c.moves.join(" ").toLowerCase().includes(query)) return false;
    return true;
  }).slice(0, 60);

  filtered.forEach((course) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "set-item-btn";
    btn.innerHTML = `
      <div style="min-width:0; flex:1;">
        <div style="font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(course.title)}</div>
        <div style="font-size:12px; color:#94a3b8; margin-top:2px;">${escapeHtml(course.moves.slice(0, 8).join(" "))}</div>
      </div>
      <span class="set-item-tag">${course.category}</span>
    `;
    btn.addEventListener("click", () => startCoachMatch(course));
    listEl.appendChild(btn);
  });
}

function startCoachMatch(course, skipBankPick = false) {
  if (typeof Chess === "undefined") return;
  if (!skipBankPick) {
    coachOpeningModal.classList.remove("active");
    openStudySetPicker({
      title: "Choose CSV Question Bank",
      subtitle: `Pick a CSV study set for ${course.title}:`,
      onSelect: () => startCoachMatch(course, true)
    });
    return;
  }
  closeOnlineSocket(false);
  clearAllTimers();
  coachOpeningModal.classList.remove("active");
  showGameView();
  setActiveNav("nav-coach-btn");

  coachSelectedCourse = course;
  coachInBook = true;
  coachAssistUsedThisTurn = false;
  currentOpponent = pendingCoachOpponent || TIERS.intermediate.opponents[0];
  activeTierKey = pendingCoachTierKey || "intermediate";

  gameMode = "coach";
  playerColor = course.side;
  boardFlipped = false;
  game = new Chess();
  gameStarted = true;
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  lastMoveSquares = [];
  fallenKingSq = null;
  frozenSquare = null;
  gameMoveRecords = [];
  reviewBestArrow = null;
  streak = 0;

  resetWorkspacePanels();
  document.getElementById("coach-panel").style.display = "block";
  document.getElementById("coach-opening-name").textContent = course.title;
  document.getElementById("flip-btn").style.display = "inline-flex";
  document.getElementById("resign-btn").style.display = "inline-flex";
  document.getElementById("side-label").textContent = `Coach Sparring (${playerColor === "w" ? "White" : "Black"}) vs ${currentOpponent.name}`;

  updateStreakDisplay();
  clearAnnotations();
  initMatchClock(selectedTimeControlKey);
  renderBoard();
  updateStatus();

  if (playerColor === "b") {
    setBadge(`${currentOpponent.name} is thinking...`, true);
    updatePlayerBars(true);
    aiTimeout = setTimeout(makeAIMove, 420);
  } else {
    updateCoachGuidance();
    askQuestion();
  }
}

function updateCoachGuidance() {
  if (gameMode !== "coach" || !game || !coachSelectedCourse) return;
  const hist = game.history();
  const statusPill = document.getElementById("coach-status-pill");
  const adviceEl = document.getElementById("coach-advice-text");
  const assistBtn = document.getElementById("coach-assist-btn");
  const bonusBox = document.getElementById("coach-bonus-box");

  bonusBox.style.display = "none";
  coachAssistUsedThisTurn = false;

  let matchesLine = hist.length < coachSelectedCourse.moves.length;
  for (let i = 0; i < hist.length && matchesLine; i++) {
    if (hist[i] !== coachSelectedCourse.moves[i]) matchesLine = false;
  }

  if (matchesLine && game.turn() === playerColor) {
    const nextSan = coachSelectedCourse.moves[hist.length];
    const probe = new Chess(game.fen());
    const m = probe.move(nextSan);
    if (m) {
      coachInBook = true;
      statusPill.textContent = "In Book";
      adviceEl.textContent = `Book line: play ${nextSan} (highlighted in green) to follow the ${coachSelectedCourse.title}.`;
      assistBtn.style.display = "none";
      drawnArrows = [{ from: m.from, to: m.to, fresh: true, fill: "#22c55e", stroke: "#15803d" }];
      renderArrows();
      return;
    }
  }

  coachInBook = false;
  statusPill.textContent = "Out of Book";
  adviceEl.textContent = "You are out of the prepared opening line. Need a tactical engine arrow? Answer a bonus question!";
  assistBtn.style.display = "block";
}

document.getElementById("coach-assist-btn").addEventListener("click", () => {
  if (gameMode !== "coach" || !game || coachAssistUsedThisTurn) return;
  const pool = getActiveQuestionPool();
  if (!pool.length) return;
  const item = pool[Math.floor(Math.random() * pool.length)];
  const bonusBox = document.getElementById("coach-bonus-box");
  const qEl = document.getElementById("coach-bonus-q");
  const optsEl = document.getElementById("coach-bonus-opts");
  const fbEl = document.getElementById("coach-bonus-fb");

  bonusBox.style.display = "block";
  fbEl.textContent = "";
  qEl.textContent = item.q;
  optsEl.innerHTML = "";

  [...item.options].sort(() => Math.random() - 0.5).forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt-btn";
    btn.textContent = opt;
    btn.addEventListener("click", () => {
      optsEl.querySelectorAll(".opt-btn").forEach((b) => (b.disabled = true));
      if (opt === item.correct) {
        btn.classList.add("correct-highlight");
        coachAssistUsedThisTurn = true;
        const best = getEngineBestMoveInfo(game, 2);
        if (best.from && best.to) {
          drawnArrows = [{ from: best.from, to: best.to, fresh: true, fill: "#22c55e", stroke: "#15803d" }];
          renderArrows();
          fbEl.style.color = "#4ade80";
          fbEl.textContent = `Coach recommends ${best.san} (shown in green)!`;
        }
      } else {
        btn.classList.add("wrong-highlight");
        fbEl.style.color = "#fda4af";
        fbEl.textContent = "Incorrect! No engine arrow this turn.";
      }
    });
    optsEl.appendChild(btn);
  });
});

// --- Online 1v1 Multiplayer Lobby & WebSocket ---
const onlineModal = document.getElementById("online-modal");

function showOnlineView(viewName) {
  ["lobby", "create", "waiting", "join"].forEach((v) => {
    const el = document.getElementById(`online-view-${v}`);
    if (el) el.style.display = v === viewName ? "block" : "none";
  });
}

function openOnlineModal() {
  const userInput = document.getElementById("online-username");
  if (currentAccount && currentAccount.username) {
    onlineUsername = currentAccount.username;
    userInput.value = onlineUsername;
    userInput.readOnly = true;
  } else {
    userInput.readOnly = false;
    try {
      const saved = localStorage.getItem(USERNAME_KEY);
      if (saved && !userInput.value) userInput.value = saved;
    } catch (e) {}
  }
  document.getElementById("online-lobby-error").textContent = "";
  showOnlineView("lobby");
  onlineModal.classList.add("active");
}

function closeOnlineSocket(notifyServer = true) {
  if (onlinePingTimer) {
    clearInterval(onlinePingTimer);
    onlinePingTimer = null;
  }
  if (onlineSocket) {
    try {
      if (notifyServer && onlineSocket.readyState === WebSocket.OPEN) {
        onlineSocket.send(JSON.stringify({ t: "leave" }));
      }
      onlineSocket.close();
    } catch (e) {}
    onlineSocket = null;
  }
}

document.getElementById("online-back-modes-btn").addEventListener("click", () => onlineModal.classList.remove("active"));
document.getElementById("online-create-back-btn").addEventListener("click", () => showOnlineView("lobby"));
document.getElementById("online-join-back-btn").addEventListener("click", () => showOnlineView("lobby"));
document.getElementById("cancel-waiting-btn").addEventListener("click", () => {
  closeOnlineSocket(true);
  showOnlineView("lobby");
});

async function fetchOnlinePublicSets() {
  if (Array.isArray(cachedStudySets) && cachedStudySets.length > 0) return cachedStudySets;

  const bases = [...new Set([SETS_FOLDER.replace(/\/+$/, ""), "public/sets"])];
  const loadedSets = [];
  const seenUrls = new Set();

  const resolveCsvUrl = (base, href) => {
    const clean = String(href || "").trim();
    if (!clean) return "";
    if (/^https?:\/\//i.test(clean) || clean.startsWith("/")) return clean;
    return `${base}/${clean.replace(/^\.?\//, "")}`;
  };

  for (const base of bases) {
    const candidates = [];

    for (const manifestName of ["index.json", "manifest.json", "sets.json"]) {
      try {
        const res = await fetch(`${base}/${manifestName}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : (Array.isArray(data && data.files) ? data.files : (Array.isArray(data && data.sets) ? data.sets : []));
          list.forEach((item) => {
            if (typeof item === "string" && /\.csv$/i.test(item.split(/[?#]/)[0])) {
              candidates.push({ url: resolveCsvUrl(base, item), name: "" });
            } else if (item && typeof item === "object") {
              const fileRef = item.file || item.url || item.path || item.filename || "";
              if (/\.csv$/i.test(fileRef.split(/[?#]/)[0])) {
                candidates.push({ url: resolveCsvUrl(base, fileRef), name: item.name || item.title || "" });
              }
            }
          });
          if (candidates.length > 0) break;
        }
      } catch (e) {}
    }

    try {
      const dirRes = await fetch(`${base}/`, { cache: "no-store" });
      const ctype = (dirRes.headers.get("content-type") || "").toLowerCase();
      if (dirRes.ok && ctype.includes("text/html")) {
        const html = await dirRes.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        doc.querySelectorAll("a[href]").forEach((a) => {
          const href = a.getAttribute("href") || "";
          const cleanPath = href.split(/[?#]/)[0];
          if (/\.csv$/i.test(cleanPath)) {
            candidates.push({ url: resolveCsvUrl(base, href), name: "" });
          }
        });
      }
    } catch (e) {}

    for (const item of candidates) {
      if (!item.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      try {
        const csvRes = await fetch(item.url, { cache: "no-store" });
        if (!csvRes.ok) continue;
        const raw = await csvRes.text();
        if (/^\s*(<!doctype\s+html|<html)/i.test(raw)) continue;
        const parsed = parseBankText(raw);
        if (parsed.length > 0) {
          const rawFile = decodeURIComponent(item.url.split(/[?#]/)[0].split("/").pop() || "Study Set");
          const cleanName = item.name || rawFile.replace(/\.csv$/i, "").replace(/[_-]+/g, " ").trim();
          loadedSets.push({
            name: cleanName,
            tag: `${parsed.length} Qs`,
            raw
          });
        }
      } catch (e) {}
    }

    if (loadedSets.length > 0) break;
  }

  if (loadedSets.length > 0) cachedStudySets = loadedSets;
  return loadedSets;
}

document.getElementById("online-goto-create-btn").addEventListener("click", () => {
  const name = document.getElementById("online-username").value.trim().slice(0, 16);
  const err = document.getElementById("online-lobby-error");
  if (!name) {
    err.textContent = "Please enter a username first.";
    return;
  }
  err.textContent = "";
  onlineUsername = name;
  try { localStorage.setItem(USERNAME_KEY, name); } catch (e) {}

  const setsList = document.getElementById("online-sets-list");
  setsList.innerHTML = "";
  document.getElementById("online-create-error").textContent = "";
  setsList.innerHTML = `<div style="color:#94a3b8; font-size:13.5px; text-align:center; padding:16px;">Loading CSV study sets from public/sets...</div>`;

  fetchOnlinePublicSets().then((publicSets) => {
    setsList.innerHTML = "";
    if (!publicSets.length) {
      setsList.innerHTML = `<div style="color:#fda4af; font-size:13.5px; text-align:center; padding:16px;">No CSV study sets found in <code>public/sets</code>.</div>`;
      return;
    }
    publicSets.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "set-item-btn";
      btn.innerHTML = `<span>${escapeHtml(s.name)}</span><span class="set-item-tag">${escapeHtml(s.tag)}</span>`;
      btn.addEventListener("click", () => createOnlineRoom(s));
      setsList.appendChild(btn);
    });
  });
  showOnlineView("create");
});

document.getElementById("online-goto-join-btn").addEventListener("click", () => {
  const name = document.getElementById("online-username").value.trim().slice(0, 16);
  const err = document.getElementById("online-lobby-error");
  if (!name) {
    err.textContent = "Please enter a username first.";
    return;
  }
  err.textContent = "";
  onlineUsername = name;
  try { localStorage.setItem(USERNAME_KEY, name); } catch (e) {}
  document.getElementById("join-room-code").value = "";
  document.getElementById("online-join-error").textContent = "";
  showOnlineView("join");
});

function connectRoomWebSocket(roomCode, isHost, studySet = null) {
  closeOnlineSocket(false);
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${proto}//${location.host}/ws/room/${roomCode}`;
  const ws = new WebSocket(wsUrl);
  onlineSocket = ws;
  onlineRoomCode = roomCode;

  ws.addEventListener("open", () => {
    const myCombined = currentAccount ? getCombinedElo(currentAccount) : 400;
    const myOnline = currentAccount ? (Number(currentAccount.onlineElo) || 400) : 400;
    const myTitle = (currentAccount && currentAccount.selectedTitle) || null;
    ws.send(JSON.stringify({
      t: "hello",
      role: isHost ? "host" : "guest",
      name: onlineUsername,
      elo: myCombined,
      onlineElo: myOnline,
      title: myTitle,
      tc: selectedTimeControlKey,
      setName: studySet ? studySet.name : "",
      setRaw: studySet ? studySet.raw : ""
    }));
    onlinePingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: "ping" }));
    }, 15000);
  });

  ws.addEventListener("message", (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }

    if (msg.t === "start") {
      const joinBtn = document.getElementById("submit-join-btn");
      if (joinBtn) {
        joinBtn.disabled = false;
        joinBtn.textContent = "Join Match";
      }
      onlineModal.classList.remove("active");
      if (msg.setRaw) loadBankFromText(msg.setRaw, msg.setName || "Online Match Set", false);
      startOnlineMatch(msg);
    } else if (msg.t === "m" && game && gameStarted) {
      const fenBefore = game.fen();
      const oppColor = playerColor === "w" ? "b" : "w";
      const move = isGambitSide(oppColor) && game.get(msg.f) && game.get(msg.f).type === "p"
        ? (applyGambitMove(msg.f, msg.to, msg.p || "q") || game.move({ from: msg.f, to: msg.to, promotion: msg.p || "q" }))
        : game.move({ from: msg.f, to: msg.to, promotion: msg.p || "q" });
      if (move) {
        if (typeof msg.wMs === "number") clocks.w = msg.wMs;
        if (typeof msg.bMs === "number") clocks.b = msg.bMs;
        if (frozenSquare && move.to === frozenSquare) frozenSquare = null;
        lastMoveSquares = [move.from, move.to];
        recordAndAnalyzeMove(fenBefore, move, false);
        renderBoard();
        afterMoveEffects(move, oppColor);
        updateStatus();
        if (!game.game_over()) {
          applyClockIncrement(oppColor);
          processTurnAfterOpponentMove();
        }
      }
    } else if (msg.t === "resign" && game && gameStarted) {
      const winnerSide = playerColor === "w" ? "White" : "Black";
      SFX.end();
      document.getElementById("status").textContent = "Opponent resigned. You win!";
      handleMatchFinished(`${winnerSide} wins — Opponent resigned!`, winnerSide);
    } else if (msg.t === "timeout" && game && gameStarted) {
      const winnerSide = msg.loser === "w" ? "Black" : "White";
      stopMatchClock();
      SFX.end();
      document.getElementById("status").textContent = `Time out! ${winnerSide} wins on time!`;
      handleMatchFinished(`${winnerSide} wins on time!`, winnerSide);
    } else if (msg.t === "error") {
      document.getElementById("online-join-error").textContent = msg.message || "Room unavailable.";
      const joinBtn = document.getElementById("submit-join-btn");
      if (joinBtn) {
        joinBtn.disabled = false;
        joinBtn.textContent = "Join Match";
      }
    }
  });

  ws.addEventListener("error", () => {
    const errEl = document.getElementById("online-join-error");
    if (errEl && !errEl.textContent) {
      errEl.textContent = "Connection failed. Please try again.";
    }
    const joinBtn = document.getElementById("submit-join-btn");
    if (joinBtn) {
      joinBtn.disabled = false;
      joinBtn.textContent = "Join Match";
    }
  });

  ws.addEventListener("close", () => {
    if (onlinePingTimer) {
      clearInterval(onlinePingTimer);
      onlinePingTimer = null;
    }
    const joinBtn = document.getElementById("submit-join-btn");
    if (joinBtn && !gameStarted) {
      joinBtn.disabled = false;
      joinBtn.textContent = "Join Match";
    }
  });
}

function createOnlineRoom(studySet) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  document.getElementById("generated-room-code").textContent = code;
  document.getElementById("waiting-set-label").textContent = `Set: ${studySet.name} — share code to start:`;
  showOnlineView("waiting");
  connectRoomWebSocket(code, true, studySet);
}

document.getElementById("copy-code-btn").addEventListener("click", () => {
  const code = document.getElementById("generated-room-code").textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  const btn = document.getElementById("copy-code-btn");
  btn.textContent = "Copied!";
  setTimeout(() => (btn.textContent = "Copy Match Code"), 1500);
});

document.getElementById("submit-join-btn").addEventListener("click", () => {
  const errEl = document.getElementById("online-join-error");
  const joinBtn = document.getElementById("submit-join-btn");
  const code = document.getElementById("join-room-code").value.trim().toUpperCase();
  if (code.length !== 5) {
    errEl.textContent = "Please enter a valid 5-character code.";
    return;
  }
  errEl.textContent = "";
  joinBtn.disabled = true;
  joinBtn.textContent = "Joining...";
  connectRoomWebSocket(code, false, null);
});

document.getElementById("join-room-code").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("submit-join-btn").click();
  }
});

function startOnlineMatch(msg) {
  if (typeof Chess === "undefined") return;
  clearAllTimers();
  showGameView();
  setActiveNav("nav-online-btn");

  gameMode = "online";
  playerColor = msg.color === "b" ? "b" : "w";
  currentOpponent = {
    name: msg.opponentName || "Opponent",
    elo: msg.opponentElo || 400,
    onlineElo: msg.opponentOnlineElo || msg.opponentElo || 400,
    title: msg.opponentTitle || null,
    subtitle: `Online 1v1 • Room ${onlineRoomCode}`
  };

  boardFlipped = false;
  game = new Chess();
  gameStarted = true;
  canMove = false;
  selectedSquare = null;
  legalTargets = [];
  lastMoveSquares = [];
  fallenKingSq = null;
  gameMoveRecords = [];
  reviewBestArrow = null;
  streak = 0;

  // Big TTT Easter Egg: freeze 1 deterministic non-king starting square if either player is named "Big TTT"
  if (isBigTTTName(onlineUsername) || isBigTTTName(currentOpponent.name)) {
    frozenSquare = pickDeterministicFrozenSquare(onlineRoomCode);
  } else {
    frozenSquare = null;
  }

  resetWorkspacePanels();
  setBankLocked(true);
  updateStreakDisplay();
  clearAnnotations();

  document.getElementById("flip-btn").style.display = "inline-flex";
  document.getElementById("resign-btn").style.display = "inline-flex";
  document.getElementById("side-label").textContent = `Online 1v1 • You are ${playerColor === "w" ? "White" : "Black"}`;

  initMatchClock(msg.tc || selectedTimeControlKey);
  renderBoard();
  updateStatus();

  if (playerColor === "w") {
    askQuestion();
  } else {
    setBadge(`Waiting for ${currentOpponent.name}...`, true);
  }
}

// Boot Application
loadSettings();
restoreAccountSession();
initQuestionBank();
