// --- Sidebar Edge Collapse Toggle ---
const sidebarEl = document.getElementById("sidebar");
document.getElementById("sidebar-edge-toggle").addEventListener("click", () => {
  sidebarEl.classList.toggle("collapsed");
  setTimeout(() => {
    if (typeof renderArrows === "function") renderArrows();
  }, 240);
});

// --- View Navigation (Landing vs Active Game vs Info) ---
function hideNonGameViews() {
  const infoEl = document.getElementById("info-view");
  if (infoEl) infoEl.style.display = "none";
  const custEl = document.getElementById("customize-view");
  if (custEl) custEl.style.display = "none";
}

function showLandingView() {
  if (typeof closeOnlineSocket === "function") closeOnlineSocket(false);
  if (typeof clearAllTimers === "function") clearAllTimers();
  if (typeof setBankLocked === "function") setBankLocked(false);
  gameStarted = false;
  canMove = false;
  document.getElementById("game-view").classList.remove("active");
  hideNonGameViews();
  document.getElementById("landing-view").style.display = "flex";
  setActiveNav("");
}

document.getElementById("brand-home-btn").addEventListener("click", showLandingView);
// Sync the STELLARR sidebar icon to the browser tab favicon
(function syncBrandFavicon() {
  const brandSvg = document.querySelector("#brand-home-btn svg");
  const faviconEl = document.getElementById("site-favicon");
  if (!brandSvg || !faviconEl) return;

  const clone = brandSvg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!clone.getAttribute("viewBox")) {
    const w = clone.getAttribute("width") || "32";
    const h = clone.getAttribute("height") || "32";
    clone.setAttribute("viewBox", `0 0 ${w} ${h}`);
  }
  const svgMarkup = new XMLSerializer().serializeToString(clone);
  faviconEl.href = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgMarkup);
})();

function showGameView() {
  document.getElementById("landing-view").style.display = "none";
  hideNonGameViews();
  document.getElementById("game-view").classList.add("active");
}

function showInfoView() {
  if (typeof closeOnlineSocket === "function") closeOnlineSocket(false);
  if (typeof clearAllTimers === "function") clearAllTimers();
  if (typeof setBankLocked === "function") setBankLocked(false);
  gameStarted = false;
  canMove = false;
  document.getElementById("landing-view").style.display = "none";
  document.getElementById("game-view").classList.remove("active");
  hideNonGameViews();
  const infoEl = document.getElementById("info-view");
  if (infoEl) infoEl.style.display = "flex";
  setActiveNav("nav-info-btn");
}

function showCustomizeView() {
  if (typeof closeOnlineSocket === "function") closeOnlineSocket(false);
  if (typeof clearAllTimers === "function") clearAllTimers();
  if (typeof setBankLocked === "function") setBankLocked(false);
  gameStarted = false;
  canMove = false;
  document.getElementById("landing-view").style.display = "none";
  document.getElementById("game-view").classList.remove("active");
  hideNonGameViews();
  const custEl = document.getElementById("customize-view");
  if (custEl) custEl.style.display = "flex";
  setActiveNav("nav-customize-btn");
  if (typeof renderCustomizerPreview === "function") renderCustomizerPreview();
}

function setActiveNav(id) {
  ["nav-play-btn", "nav-local-btn", "nav-online-btn", "nav-coach-btn", "nav-explorer-btn", "nav-info-btn", "nav-customize-btn"].forEach((btnId) => {
    const el = document.getElementById(btnId);
    if (el) el.classList.toggle("active", btnId === id);
  });
}

document.getElementById("nav-info-btn").addEventListener("click", showInfoView);
document.getElementById("info-back-home-btn").addEventListener("click", showLandingView);
document.getElementById("nav-customize-btn").addEventListener("click", showCustomizeView);
document.getElementById("cust-back-home-btn").addEventListener("click", showLandingView);

document.getElementById("nav-coach-btn").addEventListener("click", () => {
  setActiveNav("nav-coach-btn");
  openCoachSetupModal();
});

document.getElementById("nav-play-btn").addEventListener("click", () => {
  setActiveNav("nav-play-btn");
  openPlayModal();
});
document.getElementById("hero-play-btn").addEventListener("click", () => {
  setActiveNav("nav-play-btn");
  openPlayModal();
});

document.getElementById("nav-local-btn").addEventListener("click", () => {
  setActiveNav("nav-local-btn");
  selectLocalPvp();
});
document.getElementById("hero-local-btn").addEventListener("click", () => {
  setActiveNav("nav-local-btn");
  selectLocalPvp();
});

document.getElementById("nav-online-btn").addEventListener("click", () => {
  setActiveNav("nav-online-btn");
  openOnlineModal();
});
document.getElementById("hero-online-btn").addEventListener("click", () => {
  setActiveNav("nav-online-btn");
  openOnlineModal();
});

document.getElementById("nav-explorer-btn").addEventListener("click", () => {
  setActiveNav("nav-explorer-btn");
  openExplorerModal();
});
document.getElementById("hero-explorer-btn").addEventListener("click", () => {
  setActiveNav("nav-explorer-btn");
  openExplorerModal();
});

// --- Settings State & Persistence (Dramatic Effects & Move History Under ON by default) ---
const SETTINGS_KEY = "stellarr_settings_v3";
const THEMES = [
  ["Stellarr", "#dfe6f6", "#54699e", "#54699e", "#dfe6f6", "Cosmic", "#090d1a", "#222f54"],
  ["Green", "#ebecd0", "#739552", "#739552", "#ebecd0", "Tournament", "#1b2416", "#3b4d2b"],
  ["Wood", "#e6c691", "#a06f45", "#876445", "#f7e5c8", "Wood", "#2b1b10", "#593a22"],
  ["Ice", "#dee3e6", "#8ca2ad", "#8ca2ad", "#dee3e6", "Gemstone", "#0f1c24", "#2e4857"],
  ["Purple", "#ebe3f5", "#8c78b8", "#8c78b8", "#ebe3f5", "Pastel", "#1a132b", "#45346e"],
  ["Night", "#7d8596", "#4b5266", "#4b5266", "#aab2c5", "Cosmic", "#0b0e17", "#272e40"],
  ["Tournament Blue", "#dee3e6", "#4b7399", "#4b7399", "#dee3e6", "Tournament", "#0d1b2a", "#274766"],
  ["Walnut Classic", "#d9bb8c", "#7d4f2a", "#7d4f2a", "#f2dec0", "Wood", "#24150b", "#4f3018"],
  ["Mahogany", "#e8c5a8", "#8f3d2e", "#8f3d2e", "#f7dfd0", "Wood", "#29100c", "#5c241b"],
  ["Cyber Neon", "#1e293b", "#0f172a", "#38bdf8", "#f472b6", "Cosmic", "#050814", "#22d3ee"],
  ["Galaxy Nebula", "#c7d2fe", "#4338ca", "#4338ca", "#e0e7ff", "Cosmic", "#0c0a26", "#4f46e5"],
  ["Emerald Jade", "#d1fae5", "#059669", "#059669", "#ecfdf5", "Gemstone", "#041f18", "#10b981"],
  ["Ruby Velvet", "#ffe4e6", "#be123c", "#be123c", "#fff1f2", "Gemstone", "#260710", "#9f1239"],
  ["Sapphire Frost", "#dbeafe", "#1d4ed8", "#1d4ed8", "#eff6ff", "Gemstone", "#091536", "#2563eb"],
  ["Solar Amber", "#fef3c7", "#d97706", "#d97706", "#fffbeb", "Gemstone", "#261604", "#b45309"],
  ["Sakura Blossom", "#fce7f3", "#db2777", "#db2777", "#fdf2f8", "Pastel", "#290d1b", "#be185d"],
  ["Matcha Latte", "#ecfccb", "#65a30d", "#65a30d", "#f7fee7", "Pastel", "#162107", "#4d7c0f"],
  ["Lavender Dusk", "#f3e8ff", "#7e22ce", "#7e22ce", "#faf5ff", "Pastel", "#1b092e", "#6b21a8"],
  ["Coral Reef", "#ffedd5", "#ea580c", "#ea580c", "#fff7ed", "Pastel", "#291205", "#c2410c"],
  ["Mint Frost", "#ccfbf1", "#0d9488", "#0d9488", "#f0fdfa", "Pastel", "#06211e", "#0f766e"],
  ["Obsidian Gold", "#334155", "#1e293b", "#fbbf24", "#fde68a", "Cosmic", "#090b10", "#d97706"],
  ["Volcanic Ash", "#9ca3af", "#374151", "#ef4444", "#fca5a5", "Wood", "#111318", "#7f1d1d"],
  ["Desert Sand", "#f5e6cc", "#c29b61", "#9e773e", "#fbf2e1", "Wood", "#2b2112", "#785a2d"],
  ["Marble Slate", "#e2e8f0", "#64748b", "#475569", "#f8fafc", "Wood", "#0f172a", "#475569"],
  ["Forest Moss", "#d9e8d4", "#4a7c59", "#4a7c59", "#edf5eb", "Tournament", "#102116", "#2f573b"],
  ["Crimson Steel", "#e5e7eb", "#991b1b", "#991b1b", "#f9fafb", "Tournament", "#1f0909", "#7f1d1d"],
  ["Midnight Teal", "#cbd5e1", "#115e59", "#115e59", "#f1f5f9", "Cosmic", "#061a19", "#14b8a6"],
  ["Copper Bronze", "#f3d5b5", "#9c5221", "#9c5221", "#faebd7", "Gemstone", "#261307", "#7c3f18"],
  ["Monochrome Noir", "#d4d4d8", "#27272a", "#27272a", "#f4f4f5", "Tournament", "#09090b", "#52525b"],
  ["Electric Lime", "#1f2937", "#111827", "#84cc16", "#bef264", "Cosmic", "#070b12", "#65a30d"],
  ["Twilight Plum", "#e9d5ff", "#581c87", "#581c87", "#f5ebff", "Cosmic", "#140724", "#7e22ce"],
  ["Pearl Ivory", "#faf8f5", "#b0a695", "#8c8272", "#ffffff", "Pastel", "#26231e", "#78716c"]
];
const SOUND_PACK_NAMES = ["Classic", "Arcade", "Soft", "Wood"];
const PIECE_MODEL_NAMES = ["Staunton", "Wooden", "Glass", "Outline"];

const PX_ICON_SOUND_ON = `<svg class="px-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="6" width="3" height="4" fill="currentColor"/><rect x="5" y="4" width="2" height="8" fill="currentColor"/><rect x="7" y="2" width="2" height="12" fill="currentColor"/><rect x="11" y="5" width="1" height="6" fill="currentColor"/><rect x="13" y="3" width="1" height="10" fill="currentColor"/></svg><span>On</span>`;
const PX_ICON_SOUND_OFF = `<svg class="px-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="6" width="3" height="4" fill="#94a3b8"/><rect x="5" y="4" width="2" height="8" fill="#94a3b8"/><rect x="7" y="2" width="2" height="12" fill="#94a3b8"/><rect x="11" y="5" width="1" height="1" fill="#fda4af"/><rect x="14" y="5" width="1" height="1" fill="#fda4af"/><rect x="12" y="6" width="2" height="4" fill="#fda4af"/><rect x="11" y="10" width="1" height="1" fill="#fda4af"/><rect x="14" y="10" width="1" height="1" fill="#fda4af"/></svg><span>Off</span>`;
const PX_ICON_FX_ON = `<svg class="px-ico-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="7" y="1" width="2" height="14" fill="currentColor"/><rect x="1" y="7" width="14" height="2" fill="currentColor"/><rect x="5" y="5" width="6" height="6" fill="currentColor"/><rect x="12" y="2" width="2" height="2" fill="currentColor"/><rect x="2" y="12" width="2" height="2" fill="currentColor"/></svg><span>On</span>`;

let settings = {
  soundOn: true,
  soundPack: 3,      // Wood default
  boardTheme: 0,     // Stellarr cosmic slate default
  pieceModel: 0,     // Staunton default
  dramaticFx: true,  // ON by default
  showHistory: true  // Move History Under ON by default
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(settings, JSON.parse(raw));
  } catch (e) {}
  applySettings();
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

function applySettings() {
  const t = THEMES[settings.boardTheme] || THEMES[0];
  if (typeof applyBoardCustomization === "function") {
    applyBoardCustomization();
  } else {
    const st = document.documentElement.style;
    st.setProperty("--light", t[1]);
    st.setProperty("--dark", t[2]);
    st.setProperty("--cl", t[3]);
    st.setProperty("--cd", t[4]);
    document.body.dataset.pm = settings.pieceModel;
  }

  const histEl = document.getElementById("history-panel");
  if (histEl) histEl.classList.toggle("visible", !!settings.showHistory);

  const soundBtn = document.getElementById("set-sound-btn");
  if (soundBtn) {
    soundBtn.innerHTML = settings.soundOn ? PX_ICON_SOUND_ON : PX_ICON_SOUND_OFF;
    soundBtn.classList.toggle("on", !!settings.soundOn);
  }
  const packBtn = document.getElementById("set-pack-btn");
  if (packBtn) packBtn.textContent = SOUND_PACK_NAMES[settings.soundPack];

  const themeBtn = document.getElementById("set-theme-btn");
  if (themeBtn) themeBtn.textContent = t[0];

  const pieceBtn = document.getElementById("set-piece-btn");
  if (pieceBtn) pieceBtn.textContent = PIECE_MODEL_NAMES[settings.pieceModel];

  const fxBtn = document.getElementById("set-fx-btn");
  if (fxBtn) {
    if (settings.dramaticFx) {
      fxBtn.innerHTML = PX_ICON_FX_ON;
    } else {
      fxBtn.textContent = "Off";
    }
    fxBtn.classList.toggle("on", !!settings.dramaticFx);
  }

  const histBtn = document.getElementById("set-history-btn");
  if (histBtn) {
    histBtn.textContent = settings.showHistory ? "On" : "Off";
    histBtn.classList.toggle("on", !!settings.showHistory);
  }
}

const settingsModal = document.getElementById("settings-modal");
document.getElementById("settings-btn").addEventListener("click", () => {
  applySettings();
  settingsModal.classList.add("active");
});
document.getElementById("close-settings-btn").addEventListener("click", () => {
  settingsModal.classList.remove("active");
});
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) settingsModal.classList.remove("active");
});

document.getElementById("set-sound-btn").addEventListener("click", () => {
  settings.soundOn = !settings.soundOn;
  saveSettings();
  applySettings();
  if (settings.soundOn) SFX.move();
});
document.getElementById("set-pack-btn").addEventListener("click", () => {
  settings.soundPack = (settings.soundPack + 1) % SOUND_PACK_NAMES.length;
  saveSettings();
  applySettings();
  SFX.capture();
});
document.getElementById("set-theme-btn").addEventListener("click", () => {
  settings.boardTheme = (settings.boardTheme + 1) % THEMES.length;
  const nextTheme = THEMES[settings.boardTheme] || THEMES[0];
  boardCustom.boardPresetIdx = settings.boardTheme;
  boardCustom.light = nextTheme[1];
  boardCustom.dark = nextTheme[2];
  boardCustom.cl = nextTheme[3];
  boardCustom.cd = nextTheme[4];
  boardCustom.frame = nextTheme[6] || "#090d1a";
  boardCustom.border = nextTheme[7] || "#222f54";
  saveBoardCustomization();
  saveSettings();
  applySettings();
});
document.getElementById("set-piece-btn").addEventListener("click", () => {
  const shapeKeys = Object.keys(PIECE_SHAPES);
  const nextIdx = (shapeKeys.indexOf(boardCustom.pieceShape) + 1) % shapeKeys.length;
  boardCustom.pieceShape = shapeKeys[nextIdx];
  settings.pieceModel = nextIdx % PIECE_MODEL_NAMES.length;
  saveBoardCustomization();
  saveSettings();
  applySettings();
  if (typeof renderBoard === "function") renderBoard();
});
document.getElementById("set-fx-btn").addEventListener("click", () => {
  settings.dramaticFx = !settings.dramaticFx;
  saveSettings();
  applySettings();
});
document.getElementById("set-history-btn").addEventListener("click", () => {
  settings.showHistory = !settings.showHistory;
  saveSettings();
  applySettings();
  updateHistoryPanel();
});

// --- Opponents Roster Sorted into Beginner, Intermediate, Grandmaster (GM), Legend, Final Boss ---
const AVATAR_FOLDER = "avatars";
const SETS_FOLDER = "/sets";

const TIERS = {
  beginner: {
    label: "Beginner",
    depth: 2,
    qDepth: 1,
    desc: "Pick a chaotic beginner streamer or randomize:",
    opponents: [
      { name: "Jynxzi", title: null, subtitle: "Streamer • ~650 Elo • Road to 1000", avatar: "jynxi.jpg", elo: 650, noise: 240, style: "chaotic" },
      { name: "xQc", title: null, subtitle: "Streamer • ~750 Elo • Wooden Shield Legend", avatar: "xQc.jpg", elo: 750, noise: 200, style: "chaotic" },
      { name: "ohnePixel", title: null, subtitle: "Streamer • ~700 Elo • PogChamps Contender", avatar: "ohnePixel.jpg", elo: 700, noise: 220, style: "chaotic" },
      { name: "IShowSpeed", title: null, subtitle: "Creator • ~600 Elo • Chaotic Openings", avatar: "IShowSpeed.jpg", elo: 600, noise: 270, style: "chaotic" },
      { name: "Kai Cenat", title: null, subtitle: "Streamer • ~650 Elo • Learning the Horse", avatar: "Kai Cenat.jpg", elo: 650, noise: 245, style: "chaotic" },
      { name: "CaseOh", title: null, subtitle: "Streamer • ~700 Elo • Heavyweight Attacks", avatar: "CaseOh.jpg", elo: 700, noise: 220, style: "chaotic" },
      { name: "Agent00", title: null, subtitle: "Creator • ~800 Elo • PogChamps Challenger", avatar: "Agent00.jpg", elo: 800, noise: 185, style: "chaotic" }
    ]
  },
  intermediate: {
    label: "Intermediate",
    depth: 3,
    qDepth: 3,
    desc: "Pick a chess streamer/creator or randomize:",
    opponents: [
      { name: "GothamChess (Levy Rozman)", title: "GMH", subtitle: "IM • ~2340 Elo • Chess Educator & Streamer", avatar: "GothamChess.jpg", elo: 2340, noise: 28, style: "positional" },
      { name: "Alexandra Botez", title: null, subtitle: "WFM • ~2020 Elo • BotezLive Streamer", avatar: "Alexandra Botez.jpg", elo: 2020, noise: 48, style: "aggressive" },
      { name: "Andrea Botez", title: null, subtitle: "Streamer • ~1780 Elo • Aggressive Tactician", avatar: "Andrea Botez.jpg", elo: 1780, noise: 68, style: "aggressive" },
      { name: "Anna Cramling", title: null, subtitle: "WFM • ~2080 Elo • Cow Opening Specialist", avatar: "Anna Cramling.jpg", elo: 2080, noise: 44, style: "positional" },
      { name: "Eric Rosen", title: "FM", subtitle: "IM • ~2320 Elo • Stafford Gambit & Traps", avatar: "Eric Rosen.jpg", elo: 2320, noise: 30, style: "tricky" },
      { name: "Nemo Zhou (akaNemsko)", title: null, subtitle: "WGM • ~2180 Elo • Chess Streamer", avatar: "Nemo Zhou.jpeg", elo: 2180, noise: 38, style: "positional" },
      { name: "Tyler1", title: null, subtitle: "Streamer • ~1900 Elo • Cow Opening Grinder", avatar: "Tyler1.jpg", elo: 1900, noise: 56, style: "aggressive" },
      { name: "Ludwig", title: null, subtitle: "Streamer • ~1350 Elo • PogChamps Host", avatar: "Ludwig.jpg", elo: 1350, noise: 105, style: "balanced" },
      { name: "MoistCr1TiKaL", title: null, subtitle: "Creator • ~1300 Elo • 6-Move Mate Survivor", avatar: "MoistCr1TiKaL.jpg", elo: 1300, noise: 112, style: "balanced" },
      { name: "Rainn Wilson", title: null, subtitle: "Actor • ~1450 Elo • Avid Chess Enthusiast", avatar: "Rainn Wilson.jpg", elo: 1450, noise: 95, style: "balanced" }
    ]
  },
  advanced: {
    label: "Grandmaster",
    depth: 3,
    qDepth: 5,
    desc: "Pick a world-class Super-GM or randomize:",
    opponents: [
      { name: "Magnus Carlsen", title: "GM", subtitle: "GM • 2882 Elo • Endgame & Universal Mastery", avatar: "Magnus Carlsen.jpg", elo: 2882, noise: 6, style: "fischer" },
      { name: "Hikaru Nakamura", title: "GM", subtitle: "GM • 2875 Elo • Speed & Tactical Calculation", avatar: "Hikaru Nakamura.jpg", elo: 2875, noise: 8, style: "aggressive" },
      { name: "Fabiano Caruana", title: "GM", subtitle: "GM • 2805 Elo • Deep Opening Preparation", avatar: "Fabiano Caruana.jpg", elo: 2805, noise: 10, style: "positional" },
      { name: "Javokhir Sindarov", title: "GM", subtitle: "GM • 2680 Elo • Sharp Dynamic GM", avatar: "Javokhir Sindarov.jpg", elo: 2680, noise: 15, style: "aggressive" },
      { name: "Nodirbek Abdusattorov", title: "GM", subtitle: "GM • 2765 Elo • World Rapid Champion", avatar: "Nodirbek Abdusattorov.jpg", elo: 2765, noise: 12, style: "positional" },
      { name: "Wesley So", title: "GM", subtitle: "GM • 2755 Elo • Rock-Solid Positional GM", avatar: "Wesley So.jpg", elo: 2755, noise: 12, style: "positional" },
      { name: "Praggnanandhaa Rameshbabu", title: "GM", subtitle: "GM • 2750 Elo • Prodigy Super-GM", avatar: "Praggnanandhaa Rameshbabu.jpg", elo: 2750, noise: 13, style: "balanced" },
      { name: "Alireza Firouzja", title: "GM", subtitle: "GM • 2760 Elo • Creative Attacking GM", avatar: "Alireza Firouzja.jpg", elo: 2760, noise: 12, style: "tal" },
      { name: "Arjun Erigaisi", title: "GM", subtitle: "GM • 2780 Elo • Relentless 2800-Club GM", avatar: "Arjun Erigaisi.jpg", elo: 2780, noise: 11, style: "aggressive" },
      { name: "Gukesh Dommaraju", title: "GM", subtitle: "GM • 2785 Elo • World Chess Champion", avatar: "Gukesh Dommaraju.jpg", elo: 2785, noise: 10, style: "positional" }
    ]
  },
  legend: {
    label: "Legend",
    depth: 4,
    qDepth: 6,
    desc: "Challenge an all-time World Champion Legend (above GM, below Temeskin):",
    opponents: [
      {
        name: "Bobby Fischer",
        title: "SGM",
        subtitle: "World Champion • Peak 2785 • Crystal Precision & Harmony",
        avatar: "Bobby Fischer.jpg",
        avatarPath: "avatars/Bobby Fischer.jpg",
        elo: 2920,
        noise: 2,
        style: "fischer"
      },
      {
        name: "Mikhail Tal",
        title: "SGM",
        subtitle: "World Champion • Magician from Riga • Sacrificial Attack",
        avatar: "Mikhail Tal.jpg",
        avatarPath: "avatars/Mikhail Tal.jpg",
        elo: 2910,
        noise: 3,
        style: "tal"
      }
    ]
  },
  boss: {
    label: "Final Boss",
    depth: 4,
    qDepth: 7,
    desc: "Challenge the Final Boss:",
    opponents: [
      { name: "Temeskin", title: "SGM", subtitle: "1 Elo • Strongest Final Boss", avatar: null, emoji: "😈", isBoss: true, elo: 3200, noise: 0, style: "boss" }
    ]
  }
};

const STORAGE_KEY = "stellarr_bank_v1";
const USERNAME_KEY = "stellarr_username_v1";
const EXPLORER_MASTERED_KEY = "stellarr_explorer_mastered_v1";

let questionBank = [];
let lastQuestionIndex = -1;
let swapTimer = null;
let aiTimeout = null;
let unlockTimeout = null;
let endGameTimeout = null;
let streak = 0;
let pvpStreaks = { w: 0, b: 0 };
let game = null;
let gameMode = "ai"; // "ai" | "pvp" | "online" | "review" | "explorer"
let activeTierKey = "intermediate";
let activeDepth = 3;
let playerColor = "w";
let currentOpponent = null;
let lastOpponentName = "";
let canMove = false;
let gameStarted = false;
let matchRatingProcessed = false;
let selectedSquare = null;
let legalTargets = [];
let lastMoveSquares = [];
let fallenKingSq = null;
let pendingPromotion = null;
let boardFlipped = false;

// Play with Coach Mode State
let selectingForCoach = false;
let pendingCoachTierKey = "intermediate";
let pendingCoachOpponent = null;
let coachSelectedCourse = null;
let coachSideTab = "w";
let coachInBook = true;
let coachAssistUsedThisTurn = false;

// Post-Game Evaluation Bar & Game Review State
let evalBarVisible = false;
let currentEvalCp = 0;
let gameMoveRecords = []; // { ply, san, from, to, color, fenBefore, fenAfter, evalBefore, evalAfter, bestSan, bestFrom, bestTo, classification, comment }
let reviewPlyIndex = 0;
let reviewBestArrow = null; // { from, to }

// Online 1v1 & "Big TTT" Easter Egg State
let onlineSocket = null;
let onlinePingTimer = null;
let onlineRoomCode = "";
let onlineUsername = "";
let cachedStudySets = null;
let frozenSquare = null; // Big TTT Easter Egg frozen piece square

// =========================================================================
// 6. QUESTION BANK, RFC-4180 CSV LOADER & QUIZ ENGINE
// =========================================================================
const BANK_NAME_KEY = "stellarr_bank_name_v1";
let activeBankName = "";
let activeBankRaw = "";
let hasCustomBank = false;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// RFC-4180 State-Machine CSV Parser (handles commas, "" escaped quotes, and multi-line quoted cells)
function parseCsvRecords(rawText) {
  const text = String(rawText || "").replace(/^\uFEFF/, "");
  const records = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field.trim());
        records.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field.trim());
        records.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    records.push(row);
  }

  return records.filter((r) => r.some((cell) => cell !== ""));
}

function isHeaderRow(cells) {
  if (!cells || cells.length < 2) return false;
  const joined = cells.slice(0, 6).join(" ").toLowerCase();
  const c0 = cells[0].toLowerCase();
  const c1 = (cells[1] || "").toLowerCase();
  if (/^(question|question\s*#|question\s*text|prompt|term|card)$/.test(c0)) return true;
  if (/question/.test(c0) && /(answer|correct|wrong|option|choice|definition)/.test(joined)) return true;
  if (/question\s*text/.test(c1) && /answer/.test(joined)) return true;
  return false;
}

function parseBankText(rawText) {
  const trimmedInput = String(rawText || "").trim();
  if (!trimmedInput) return [];

  // Support pipe-delimited manual lines when input uses unquoted "|" without CSV commas
  const usePipeMode = trimmedInput.includes("|") && !trimmedInput.includes(",") && !trimmedInput.includes('"');
  const rows = usePipeMode
    ? trimmedInput.split(/\r?\n/).map((line) => line.split("|").map((s) => s.trim())).filter((r) => r.some(Boolean))
    : parseCsvRecords(trimmedInput);

  if (!rows.length) return [];

  let startIdx = 0;
  let isBlooketFormat = false;

  if (isHeaderRow(rows[0])) {
    const hdr = rows[0].map((h) => h.toLowerCase());
    if (hdr.includes("question text") && (hdr.includes("answer 1") || hdr.includes("correct answer(s)"))) {
      isBlooketFormat = true;
    }
    startIdx = 1;
  } else if (rows[0].length >= 8 && /^\d+$/.test(rows[0][0]) && /^[1-4](\s*,\s*[1-4])*$/.test(rows[0][7])) {
    isBlooketFormat = true;
  }

  const parsed = [];
  const twoColumnDrafts = [];

  for (let i = startIdx; i < rows.length; i++) {
    const parts = rows[i];
    if (!parts || parts.length < 2) continue;

    if (isBlooketFormat && parts.length >= 6) {
      const q = (parts[1] || "").trim();
      const candidates = [parts[2], parts[3], parts[4], parts[5]].map((s) => (s || "").trim()).filter(Boolean);
      const correctRaw = (parts[7] || "").trim();
      if (!q || candidates.length < 2) continue;

      let correct = "";
      const firstCorrectIdx = parseInt(correctRaw.split(",")[0], 10);
      if (!Number.isNaN(firstCorrectIdx) && firstCorrectIdx >= 1 && firstCorrectIdx <= 4 && parts[firstCorrectIdx + 1]) {
        correct = parts[firstCorrectIdx + 1].trim();
      } else {
        correct = candidates.find((c) => c.toLowerCase() === correctRaw.toLowerCase()) || candidates[0];
      }

      const uniqueOpts = [...new Set([correct, ...candidates])];
      if (uniqueOpts.length >= 2) {
        parsed.push({ q, correct, options: uniqueOpts });
      }
      continue;
    }

    if (parts.length === 2) {
      const [q, correct] = parts;
      if (q && correct) twoColumnDrafts.push({ q, correct });
      continue;
    }

    const [q, correct, ...wrongs] = parts;
    const cleanWrongs = [...new Set(wrongs.filter((w) => w && w.toLowerCase() !== correct.toLowerCase()))];
    if (q && correct && cleanWrongs.length > 0) {
      parsed.push({ q, correct, options: [correct, ...cleanWrongs] });
    }
  }

  if (parsed.length === 0 && twoColumnDrafts.length >= 2) {
    const allAnswers = [...new Set(twoColumnDrafts.map((d) => d.correct))];
    twoColumnDrafts.forEach(({ q, correct }) => {
      const distractors = allAnswers.filter((a) => a !== correct).sort(() => Math.random() - 0.5).slice(0, 3);
      if (distractors.length > 0) {
        parsed.push({ q, correct, options: [correct, ...distractors] });
      }
    });
  }

  return parsed;
}

function getActiveQuestionPool() {
  return questionBank;
}

function saveBankToStorage(raw, name = "Custom Study Set") {
  try {
    localStorage.setItem(STORAGE_KEY, raw);
    localStorage.setItem(BANK_NAME_KEY, name);
  } catch (e) {}
}

function loadBankFromText(rawText, setName = "Custom Study Set", persist = true) {
  const parsed = parseBankText(rawText);
  const statusEl = document.getElementById("bank-status");
  const countEl = document.getElementById("bank-count");
  if (!parsed.length) {
    if (statusEl) {
      statusEl.style.color = "#fda4af";
      statusEl.textContent = "No valid questions found. Check CSV or pipe format.";
    }
    return false;
  }
  questionBank = parsed;
  lastQuestionIndex = -1;
  activeBankName = setName;
  activeBankRaw = rawText;
  hasCustomBank = true;
  if (countEl) countEl.textContent = `${questionBank.length} question${questionBank.length === 1 ? "" : "s"}`;
  if (statusEl) {
    statusEl.style.color = "#4ade80";
    statusEl.textContent = `Loaded "${setName}" (${questionBank.length} questions).`;
  }
  if (persist) saveBankToStorage(rawText, setName);
  return true;
}

function initQuestionBank() {
  const defaultSet = [
    "What piece can jump over other pieces? | Knight | Rook | Bishop | Queen",
    "How many squares are on a standard chessboard? | 64 | 32 | 81 | 48",
    "Which move puts the king and rook to safety simultaneously? | Castling | En Passant | Promotion | Fianchetto",
    "Which pawn capture only occurs immediately after a two-square pawn advance? | En Passant | Fork | Skewer | Pin"
  ].join("\n");

  let loaded = false;
  try {
    const savedRaw = localStorage.getItem(STORAGE_KEY);
    const savedName = localStorage.getItem(BANK_NAME_KEY) || "Saved Study Set";
    if (savedRaw) loaded = loadBankFromText(savedRaw, savedName, false);
  } catch (e) {}

  if (!loaded) {
    loadBankFromText(defaultSet, "Starter Chess Set", false);
    hasCustomBank = false;
  }
}

function askQuestion() {
  if (!game || !gameStarted || game.game_over()) return;
  const pool = getActiveQuestionPool();
  const quizBox = document.getElementById("quiz-box");
  const qText = document.getElementById("q-text");
  const qOpts = document.getElementById("q-options");
  const fb = document.getElementById("feedback");
  const bar = document.getElementById("countdown-bar");

  if (!pool.length) {
    setBadge("Load a CSV set first!", true);
    quizBox.style.display = "none";
    return;
  }

  canMove = false;
  const activeSide = gameMode === "pvp" ? (game.turn() === "w" ? "White" : "Black") : "Your";
  setBadge(`🔒 ${activeSide} Move Locked — Answer Question`, true);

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

  quizBox.style.display = "block";
  bar.style.display = "none";
  fb.textContent = "";
  qText.textContent = item.q;
  qOpts.innerHTML = "";

  const shuffled = [...item.options].sort(() => Math.random() - 0.5);
  shuffled.forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt-btn";
    btn.textContent = opt;
    btn.addEventListener("click", () => handleQuizAnswer(btn, opt === item.correct));
    qOpts.appendChild(btn);
  });
}

function handleQuizAnswer(btnEl, isCorrect) {
  const fb = document.getElementById("feedback");
  const allBtns = document.querySelectorAll("#q-options .opt-btn");
  allBtns.forEach((b) => (b.disabled = true));

  if (!game || !gameStarted || game.game_over()) return;

  if (isCorrect) {
    btnEl.classList.add("correct-highlight");
    if (gameMode === "pvp") {
      pvpStreaks[game.turn()]++;
    } else {
      streak++;
    }
    updateStreakDisplay();
    canMove = true;
    fb.style.color = "#4ade80";
    fb.textContent = "Correct! Make your move on the board.";
    setBadge("✅ Move Unlocked!", false);
  } else {
    btnEl.classList.add("wrong-highlight");
    if (gameMode === "pvp") {
      pvpStreaks[game.turn()] = 0;
    } else {
      streak = 0;
    }
    updateStreakDisplay();
    fb.style.color = "#fda4af";
    fb.textContent = "Incorrect! Loading a new question in 1.4s...";
    const bar = document.getElementById("countdown-bar");
    const fill = bar.querySelector(".progress-bar");
    bar.style.display = "block";
    fill.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: 1400, easing: "linear" });
    swapTimer = setTimeout(() => askQuestion(), 1400);
  }
}

// Question Bank Controls & CSV Drag/Drop
const dropzone = document.getElementById("dropzone");
const csvFileInput = document.getElementById("csv-file");

dropzone.addEventListener("click", () => csvFileInput.click());
dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) readCsvFile(file);
});
csvFileInput.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) readCsvFile(file);
  csvFileInput.value = "";
});

function readCsvFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || "");
    document.getElementById("bank-input").value = text;
    loadBankFromText(text, file.name.replace(/\.csv$/i, ""));
  };
  reader.readAsText(file);
}

document.getElementById("load-bank-btn").addEventListener("click", () => {
  const raw = document.getElementById("bank-input").value;
  loadBankFromText(raw, "Custom Manual Set");
});

document.getElementById("download-template-btn").addEventListener("click", () => {
  const csvTemplate = [
    '"Blooket Import Template"',
    '"Question #","Question Text","Answer 1","Answer 2","Answer 3","Answer 4","Time Limit (sec)","Correct Answer(s)"',
    '1,"What is the only piece that cannot be captured?","King","Queen","Rook","Pawn",20,"1"',
    '2,"Which square does the White Queen start on?","d1","e1","d8","e8",20,"1"'
  ].join("\n");
  const blob = new Blob([csvTemplate], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "stellarr_blooket_template.csv";
  a.click();
  URL.revokeObjectURL(url);
});

// --- Study Sets Library ---
const BUILTIN_STUDY_SETS = [
  {
    name: "Chess Tactics & Rules Fundamentals",
    tag: "Chess • 8 Qs",
    raw: [
      "What is a simultaneous attack on two pieces called? | Fork | Pin | Skewer | Discovered Attack",
      "Which piece can only move on squares of one color? | Bishop | Knight | Rook | Queen",
      "What is the maximum number of queens one side can have? | 9 | 1 | 2 | 8",
      "What happens when a player has no legal moves and is not in check? | Stalemate | Checkmate | Castling | Perpetual Check",
      "Which move attacks a valuable piece that must move, exposing a piece behind it? | Skewer | Pin | Fork | Outpost",
      "How many pawns does each player start with? | 8 | 6 | 10 | 16",
      "Which opening starts with 1. e4 e5 2. Nf3 Nc6 3. Bb5? | Ruy Lopez | Italian Game | Sicilian Defense | French Defense",
      "What is the value of a standard Rook in pawns? | 5 | 3 | 9 | 1"
    ].join("\n")
  },
  {
    name: "World Capitals & Geography",
    tag: "Geography • 6 Qs",
    raw: [
      "What is the capital city of Japan? | Tokyo | Kyoto | Osaka | Seoul",
      "Which river is the longest in South America? | Amazon River | Nile River | Mississippi River | Danube River",
      "What is the capital of Australia? | Canberra | Sydney | Melbourne | Perth",
      "Which desert is the largest hot desert in the world? | Sahara | Gobi | Mojave | Atacama",
      "What is the capital of Canada? | Ottawa | Toronto | Vancouver | Montreal",
      "Mount Everest lies on the border of Nepal and which country? | China | India | Bhutan | Pakistan"
    ].join("\n")
  },
  {
    name: "Biology & Cell Science",
    tag: "Science • 6 Qs",
    raw: [
      "Which organelle generates most of a eukaryotic cell's ATP? | Mitochondrion | Ribosome | Golgi Apparatus | Lysosome",
      "What molecule carries genetic instructions in living organisms? | DNA | Glucose | Hemoglobin | Cellulose",
      "During which phase of mitosis do sister chromatids separate? | Anaphase | Prophase | Metaphase | Telophase",
      "What gas do plants absorb from the atmosphere during photosynthesis? | Carbon Dioxide | Nitrogen | Oxygen | Methane",
      "Which macromolecule is made of amino acid monomers? | Protein | Lipid | Nucleic Acid | Carbohydrate",
      "What is the diffusion of water across a selectively permeable membrane called? | Osmosis | Active Transport | Endocytosis | Exocytosis"
    ].join("\n")
  }
];

const setsModal = document.getElementById("sets-modal");
document.getElementById("browse-sets-btn").addEventListener("click", () => {
  const listEl = document.getElementById("bank-sets-list");
  listEl.innerHTML = "";
  BUILTIN_STUDY_SETS.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "set-item-btn";
    btn.innerHTML = `<span>${escapeHtml(s.name)}</span><span class="set-item-tag">${escapeHtml(s.tag)}</span>`;
    btn.addEventListener("click", () => {
      document.getElementById("bank-input").value = s.raw;
      loadBankFromText(s.raw, s.name);
      setsModal.classList.remove("active");
    });
    listEl.appendChild(btn);
  });
  setsModal.classList.add("active");
});
document.getElementById("close-sets-btn").addEventListener("click", () => setsModal.classList.remove("active"));

// --- Elo Rating System, Titles & Local Player Account Management ---
const ACCOUNTS_KEY = "stellarr_accounts_v1";
const CURRENT_USER_KEY = "stellarr_current_user_v1";
let currentAccount = null;
let accountAuthMode = "register";
let pendingAuthAvatarDataUrl = "";

const CHESS_TITLES = {
  CM: { name: "Candidate Master", desc: "Reach 2200+ Combined Elo" },
  FM: { name: "FIDE Master", desc: "Reach 2300+ Combined Elo" },
  IM: { name: "International Master", desc: "Reach 2400+ Combined Elo" },
  GM: { name: "Grandmaster", desc: "Reach 2500+ Combined Elo" },
  SGM: { name: "Super Grandmaster", desc: "Reach 3000+ Combined Elo & 5+ Super GM wins" },
  GMH: { name: "GM Hunter", desc: "Earn 30+ wins vs GM or Super GM opponents" },
  UGMD: { name: "Ultimate GM Destroyer", desc: "Earn 20+ wins vs Super GM opponents" }
};

function parseOpponentTitleCode(rawTitle) {
  if (!rawTitle) return null;
  const code = String(rawTitle).trim().toUpperCase();
  return CHESS_TITLES[code] ? code : null;
}

function getOpponentTitleCode(opp) {
  if (!opp) return null;
  if (opp.isBoss || opp.name === "Temeskin") return "SGM";
  return parseOpponentTitleCode(opp.title);
}

function renderTitleBadge(code) {
  const valid = parseOpponentTitleCode(code);
  if (!valid) return "";
  const fullName = CHESS_TITLES[valid].name;
  return `<span class="title-badge-pill" data-title-code="${valid}" data-title-full="${escapeHtml(fullName)}" title="${escapeHtml(fullName)}">${valid}</span>`;
}

function createTitleBadgeElement(code) {
  const valid = parseOpponentTitleCode(code);
  if (!valid) return null;
  const span = document.createElement("span");
  span.className = "title-badge-pill";
  span.dataset.titleCode = valid;
  span.dataset.titleFull = CHESS_TITLES[valid].name;
  span.title = CHESS_TITLES[valid].name;
  span.textContent = valid;
  return span;
}

function syncOneWayEloFloor(acc) {
  if (!acc) return;
  const online = Number(acc.onlineElo) || 400;
  const bots = Number(acc.botsElo) || 400;
  const minBots = Math.max(400, online - 400);
  if (bots < minBots) {
    acc.botsElo = minBots;
    acc.bots = minBots;
  }
}

function getCombinedElo(acc) {
  if (!acc) return 400;
  const O = Math.max(100, Number(acc.onlineElo) || 400);
  const B = Math.max(100, Number(acc.botsElo) || 400);
  const unlockFactor = Math.min(1, Math.max(0.5, O / 1200));
  const effectiveB = 400 + (B - 400) * unlockFactor;
  const baseBlend = 0.55 * O + 0.45 * effectiveB;
  const synergy = Math.max(0, Math.min(O, B) - 600) * 0.14;
  return Math.round(baseBlend + synergy);
}

function parseOpponentOnlineElo(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 400;
}

function calculateArcadeEloDelta(myElo, oppElo, resultType, mode) {
  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const actual = resultType === "win" ? 1 : resultType === "draw" ? 0.5 : 0;
  const k = mode === "online" ? 36 : 28;
  let delta = Math.round(k * (actual - expected));
  if (resultType === "win" && delta < 4) delta = 4;
  if (resultType === "loss" && delta > -3) delta = -3;
  return delta;
}

function normalizeAccountProfile(acc) {
  if (!acc) return acc;
  acc.onlineElo = Math.max(100, Number(acc.onlineElo ?? acc.online) || 400);
  acc.botsElo = Math.max(100, Number(acc.botsElo ?? acc.bots) || 400);
  acc.online = acc.onlineElo;
  acc.bots = acc.botsElo;
  syncOneWayEloFloor(acc);
  if (!Array.isArray(acc.unlockedTitles)) acc.unlockedTitles = [];
  acc.gmWins = Number(acc.gmWins) || 0;
  acc.sgmWins = Number(acc.sgmWins) || 0;
  return acc;
}

function evaluateTitleUnlocks(acc, oppTitleCode, didWin) {
  if (!acc) return [];
  normalizeAccountProfile(acc);
  if (didWin && oppTitleCode) {
    if (oppTitleCode === "GM" || oppTitleCode === "SGM") acc.gmWins++;
    if (oppTitleCode === "SGM") acc.sgmWins++;
  }
  const comb = getCombinedElo(acc);
  const newlyUnlocked = [];
  const grant = (code) => {
    if (!acc.unlockedTitles.includes(code)) {
      acc.unlockedTitles.push(code);
      newlyUnlocked.push(code);
    }
  };
  if (comb >= 2200) grant("CM");
  if (comb >= 2300) grant("FM");
  if (comb >= 2400) grant("IM");
  if (comb >= 2500) grant("GM");
  if (comb >= 3000 && acc.sgmWins >= 5) grant("SGM");
  if (acc.gmWins >= 30) grant("GMH");
  if (acc.sgmWins >= 20) grant("UGMD");

  if (newlyUnlocked.length > 0 && !acc.manualTitleChosen) {
    acc.selectedTitle = newlyUnlocked[newlyUnlocked.length - 1];
  }
  return newlyUnlocked;
}

function getSelfEloBreakdown() {
  if (!currentAccount) {
    return { label: "Guest • Elo", onlineElo: 400, botsElo: 400, combinedElo: 400, combinedLabel: "400" };
  }
  normalizeAccountProfile(currentAccount);
  const c = getCombinedElo(currentAccount);
  return {
    label: `${currentAccount.username} • Elo`,
    onlineElo: currentAccount.onlineElo,
    botsElo: currentAccount.botsElo,
    combinedElo: c,
    combinedLabel: String(c)
  };
}

function getOpponentEloBreakdown(opp, mode) {
  const name = (opp && opp.name) || "Opponent";
  if (mode === "online") {
    const oElo = parseOpponentOnlineElo(opp && (opp.onlineElo ?? opp.elo));
    return { label: `${name} • Online`, onlineElo: oElo, botsElo: oElo, combinedElo: oElo, combinedLabel: String(oElo) };
  }
  const isBoss = Boolean(opp && (opp.isBoss || opp.name === "Temeskin"));
  const bElo = isBoss ? 3200 : (Number(opp && opp.elo) || 800);
  return {
    label: `${name} • AI`,
    onlineElo: bElo,
    botsElo: bElo,
    combinedElo: bElo,
    combinedLabel: isBoss ? "1 (3200)" : String(bElo)
  };
}

// Elo Breakdown Popover & Title Hover Tooltip
let eloPopoverPinnedKey = null;
let eloPopoverHoverKey = null;
const eloPopoverEl = document.createElement("div");
eloPopoverEl.id = "elo-breakdown-popover";
document.body.appendChild(eloPopoverEl);

const eloDataMap = new Map();
function renderEloBreakdownPopover(key) {
  const entry = eloDataMap.get(key);
  if (!entry || !entry.el || !document.body.contains(entry.el)) {
    eloPopoverEl.style.display = "none";
    return;
  }
  const d = entry.data;
  const isPinned = eloPopoverPinnedKey === key;
  eloPopoverEl.classList.toggle("pinned", isPinned);
  eloPopoverEl.innerHTML = `
    <div class="elo-pop-header">
      <span>${escapeHtml(d.label)}</span>
      ${isPinned ? '<span class="elo-pop-pin-tag">Pinned</span>' : ""}
    </div>
    <div class="elo-pop-row"><span>Online Elo</span><span class="elo-pop-val">${d.onlineElo}</span></div>
    <div class="elo-pop-row"><span>Bots Elo</span><span class="elo-pop-val">${d.botsElo}</span></div>
    <div class="elo-pop-row total"><span>Combined Elo</span><span class="elo-pop-val">${d.combinedLabel || d.combinedElo}</span></div>
  `;
  const rect = entry.el.getBoundingClientRect();
  eloPopoverEl.style.display = "block";
  const popRect = eloPopoverEl.getBoundingClientRect();
  const left = Math.max(10, Math.min(window.innerWidth - popRect.width - 10, rect.left));
  const top = rect.bottom + 8 + popRect.height > window.innerHeight ? rect.top - popRect.height - 8 : rect.bottom + 8;
  eloPopoverEl.style.left = `${left}px`;
  eloPopoverEl.style.top = `${Math.max(10, top)}px`;
}

function attachEloPopoverTrigger(pillEl, key, data) {
  eloDataMap.set(key, { el: pillEl, data });
  pillEl.addEventListener("mouseenter", () => {
    eloPopoverHoverKey = key;
    if (!eloPopoverPinnedKey) renderEloBreakdownPopover(key);
  });
  pillEl.addEventListener("mouseleave", () => {
    if (eloPopoverHoverKey === key) eloPopoverHoverKey = null;
    if (!eloPopoverPinnedKey) eloPopoverEl.style.display = "none";
  });
  pillEl.addEventListener("click", (e) => {
    e.stopPropagation();
    eloPopoverPinnedKey = eloPopoverPinnedKey === key ? null : key;
    if (eloPopoverPinnedKey) renderEloBreakdownPopover(key);
    else eloPopoverEl.style.display = "none";
  });
}

document.addEventListener("click", () => {
  if (eloPopoverPinnedKey) {
    eloPopoverPinnedKey = null;
    eloPopoverEl.style.display = "none";
  }
});

const titleTooltipEl = document.createElement("div");
titleTooltipEl.id = "title-pill-tooltip";
document.body.appendChild(titleTooltipEl);
document.addEventListener("mouseover", (e) => {
  const badge = e.target.closest(".title-badge-pill");
  if (!badge) return;
  titleTooltipEl.textContent = badge.dataset.titleFull || badge.dataset.titleCode || "";
  titleTooltipEl.style.display = "block";
  const r = badge.getBoundingClientRect();
  titleTooltipEl.style.left = `${Math.max(8, r.left)}px`;
  titleTooltipEl.style.top = `${Math.max(8, r.top - 32)}px`;
});
document.addEventListener("mouseout", (e) => {
  if (e.target.closest(".title-badge-pill")) titleTooltipEl.style.display = "none";
});

function loadAccountStore() {
  try {
    const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
    const activeKey = localStorage.getItem(CURRENT_USER_KEY) || "";
    return { accounts: accounts && typeof accounts === "object" ? accounts : {}, activeKey };
  } catch (e) {
    return { accounts: {}, activeKey: "" };
  }
}

function saveAccountStore(accounts, activeKey) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    localStorage.setItem(CURRENT_USER_KEY, activeKey || "");
  } catch (e) {}
}

function commitLiveAccountElo() {
  if (!currentAccount) return;
  const key = currentAccount.username.toLowerCase();
  const { accounts } = loadAccountStore();
  accounts[key] = currentAccount;
  saveAccountStore(accounts, key);
}

function renderAvatarNode(el, dataUrl, fallbackText) {
  if (!el) return;
  el.innerHTML = "";
  if (dataUrl) {
    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = "Avatar";
    el.appendChild(img);
  } else {
    el.textContent = fallbackText;
  }
}

function resizeImageFileToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 96, 96);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => reject(new Error("Could not decode image."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function updateAccountUI() {
  const avEl = document.getElementById("sidebar-profile-av");
  const nameEl = document.getElementById("sidebar-profile-name");
  const eloEl = document.getElementById("sidebar-profile-elo");

  if (currentAccount) {
    normalizeAccountProfile(currentAccount);
    renderAvatarNode(avEl, currentAccount.avatar, getInitials(currentAccount.username));
    const badgeHtml = currentAccount.selectedTitle ? renderTitleBadge(currentAccount.selectedTitle) + " " : "";
    nameEl.innerHTML = `${badgeHtml}${escapeHtml(currentAccount.username)}`;
    eloEl.textContent = `Combined Elo: ${getCombinedElo(currentAccount)}`;
  } else {
    renderAvatarNode(avEl, "", "👤");
    nameEl.textContent = "Sign In / Create Profile";
    eloEl.textContent = "Local Profile";
  }
  if (game) updatePlayerBars(false);
}

function restoreAccountSession() {
  const { accounts, activeKey } = loadAccountStore();
  if (activeKey && accounts[activeKey]) {
    currentAccount = normalizeAccountProfile(accounts[activeKey]);
    onlineUsername = currentAccount.username;
  }
  updateAccountUI();
}

const accountModal = document.getElementById("account-modal");

function setAccountAuthTab(mode) {
  accountAuthMode = mode;
  document.getElementById("acc-tab-register").classList.toggle("active", mode === "register");
  document.getElementById("acc-tab-login").classList.toggle("active", mode === "login");
  document.getElementById("acc-register-extras").style.display = mode === "register" ? "block" : "none";
  document.getElementById("acc-auth-submit-btn").textContent = mode === "register" ? "Create Profile" : "Log In";
  document.getElementById("acc-auth-error").textContent = "";
  refreshAuthAvatarPreview();
}

function refreshAuthAvatarPreview() {
  const previewEl = document.getElementById("acc-auth-pfp-preview");
  const uname = document.getElementById("acc-username-input").value.trim();
  const monogram = uname ? getInitials(uname) : "?";
  if (accountAuthMode === "register" && pendingAuthAvatarDataUrl) {
    renderAvatarNode(previewEl, pendingAuthAvatarDataUrl, monogram);
  } else {
    renderAvatarNode(previewEl, "", monogram);
  }
}

function renderUnlockedTitlesPicker() {
  const listEl = document.getElementById("acc-unlocked-titles-list");
  if (!listEl || !currentAccount) return;
  listEl.innerHTML = "";

  const noneBtn = document.createElement("button");
  noneBtn.type = "button";
  noneBtn.className = "title-choice-pill" + (!currentAccount.selectedTitle ? " active" : "");
  noneBtn.textContent = "No Title";
  noneBtn.addEventListener("click", () => {
    currentAccount.selectedTitle = null;
    currentAccount.manualTitleChosen = true;
    commitLiveAccountElo();
    renderUnlockedTitlesPicker();
    updateAccountUI();
  });
  listEl.appendChild(noneBtn);

  if (!currentAccount.unlockedTitles.length) {
    const hint = document.createElement("span");
    hint.style.cssText = "font-size:12px; color:#94a3b8; align-self:center; margin-left:4px;";
    hint.textContent = "Reach 2200+ Combined Elo or defeat GMs to unlock titles!";
    listEl.appendChild(hint);
    return;
  }

  currentAccount.unlockedTitles.forEach((code) => {
    if (!CHESS_TITLES[code]) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "title-choice-pill" + (currentAccount.selectedTitle === code ? " active" : "");
    btn.innerHTML = `${renderTitleBadge(code)}<span>${escapeHtml(CHESS_TITLES[code].name)}</span>`;
    btn.addEventListener("click", () => {
      currentAccount.selectedTitle = code;
      currentAccount.manualTitleChosen = true;
      commitLiveAccountElo();
      renderUnlockedTitlesPicker();
      updateAccountUI();
    });
    listEl.appendChild(btn);
  });
}

function openAccountModal() {
  document.getElementById("acc-auth-error").textContent = "";
  document.getElementById("acc-prof-status").textContent = "";
  if (currentAccount) {
    normalizeAccountProfile(currentAccount);
    document.getElementById("account-view-auth").style.display = "none";
    document.getElementById("account-view-profile").style.display = "block";
    document.getElementById("acc-prof-username-locked").textContent = currentAccount.username;
    document.getElementById("acc-stat-combined").textContent = String(getCombinedElo(currentAccount));
    document.getElementById("acc-stat-online").textContent = String(currentAccount.onlineElo);
    document.getElementById("acc-stat-bots").textContent = String(currentAccount.botsElo);
    document.getElementById("acc-prof-bio-input").value = currentAccount.bio || "";
    renderAvatarNode(document.getElementById("acc-prof-pfp-preview"), currentAccount.avatar, getInitials(currentAccount.username));
    renderUnlockedTitlesPicker();
  } else {
    document.getElementById("account-view-auth").style.display = "block";
    document.getElementById("account-view-profile").style.display = "none";
    pendingAuthAvatarDataUrl = "";
    document.getElementById("acc-username-input").value = "";
    document.getElementById("acc-pin-input").value = "";
    document.getElementById("acc-bio-input").value = "";
    setAccountAuthTab("register");
  }
  accountModal.classList.add("active");
}

document.getElementById("profile-btn").addEventListener("click", openAccountModal);
document.getElementById("close-account-modal-btn").addEventListener("click", () => accountModal.classList.remove("active"));
document.getElementById("close-account-profile-btn").addEventListener("click", () => accountModal.classList.remove("active"));
accountModal.addEventListener("click", (e) => {
  if (e.target === accountModal) accountModal.classList.remove("active");
});

document.getElementById("acc-tab-register").addEventListener("click", () => setAccountAuthTab("register"));
document.getElementById("acc-tab-login").addEventListener("click", () => setAccountAuthTab("login"));
document.getElementById("acc-username-input").addEventListener("input", refreshAuthAvatarPreview);

document.getElementById("acc-auth-submit-btn").addEventListener("click", () => {
  const errEl = document.getElementById("acc-auth-error");
  const rawUser = document.getElementById("acc-username-input").value.trim().slice(0, 16);
  const rawPin = document.getElementById("acc-pin-input").value.trim();

  if (!rawUser) {
    errEl.textContent = "Please enter a username (1–16 characters).";
    return;
  }
  if (!/^\d{4,}$/.test(rawPin)) {
    errEl.textContent = "PIN must be digits only (at least 4 digits).";
    return;
  }

  const key = rawUser.toLowerCase();
  const { accounts } = loadAccountStore();

  if (accountAuthMode === "register") {
    if (accounts[key]) {
      errEl.textContent = "That username already exists. Switch to Log In or choose another.";
      return;
    }
    const rawBio = document.getElementById("acc-bio-input").value.trim().slice(0, 100);
    const newAccount = {
      username: rawUser,
      pin: rawPin,
      bio: rawBio,
      avatar: pendingAuthAvatarDataUrl || "",
      onlineElo: 400,
      botsElo: 400,
      bots: 400,
      online: 400,
      unlockedTitles: [],
      selectedTitle: null,
      manualTitleChosen: false,
      gmWins: 0,
      sgmWins: 0
    };
    accounts[key] = newAccount;
    saveAccountStore(accounts, key);
    currentAccount = newAccount;
    onlineUsername = newAccount.username;
    try { localStorage.setItem(USERNAME_KEY, newAccount.username); } catch (e) {}
    updateAccountUI();
    accountModal.classList.remove("active");
  } else {
    const existing = accounts[key];
    if (!existing) {
      errEl.textContent = "No account found with that username.";
      return;
    }
    if (existing.pin !== rawPin) {
      errEl.textContent = "Incorrect numeric PIN.";
      return;
    }
    saveAccountStore(accounts, key);
    currentAccount = normalizeAccountProfile(existing);
    onlineUsername = existing.username;
    try { localStorage.setItem(USERNAME_KEY, existing.username); } catch (e) {}
    updateAccountUI();
    accountModal.classList.remove("active");
  }
});

function wireAvatarDropzone(zoneId, inputId, onImageFile) {
  const zone = document.getElementById(zoneId);
  const input = document.getElementById(inputId);
  if (!zone || !input) return;
  zone.addEventListener("click", () => input.click());
  zone.addEventListener("dragenter", (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.add("dragover");
  });
  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    zone.classList.add("dragover");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.remove("dragover");
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) onImageFile(file);
  });
  input.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) onImageFile(file);
    input.value = "";
  });
}

wireAvatarDropzone("acc-auth-dropzone", "acc-auth-pfp-file", async (file) => {
  const errEl = document.getElementById("acc-auth-error");
  try {
    pendingAuthAvatarDataUrl = await resizeImageFileToAvatarDataUrl(file);
    errEl.textContent = "";
    refreshAuthAvatarPreview();
  } catch (err) {
    errEl.textContent = err.message || "Could not process image.";
  }
});

wireAvatarDropzone("acc-prof-dropzone", "acc-prof-pfp-file", async (file) => {
  if (!currentAccount) return;
  const statusEl = document.getElementById("acc-prof-status");
  try {
    const dataUrl = await resizeImageFileToAvatarDataUrl(file);
    const key = currentAccount.username.toLowerCase();
    const { accounts } = loadAccountStore();
    currentAccount.avatar = dataUrl;
    accounts[key] = currentAccount;
    saveAccountStore(accounts, key);
    renderAvatarNode(document.getElementById("acc-prof-pfp-preview"), dataUrl, getInitials(currentAccount.username));
    statusEl.style.color = "#4ade80";
    statusEl.textContent = "Profile picture updated!";
    updateAccountUI();
  } catch (err) {
    statusEl.style.color = "#fda4af";
    statusEl.textContent = err.message || "Could not process image.";
  }
});

document.getElementById("acc-remove-pfp-btn").addEventListener("click", () => {
  if (!currentAccount) return;
  const key = currentAccount.username.toLowerCase();
  const { accounts } = loadAccountStore();
  currentAccount.avatar = "";
  accounts[key] = currentAccount;
  saveAccountStore(accounts, key);
  renderAvatarNode(document.getElementById("acc-prof-pfp-preview"), "", getInitials(currentAccount.username));
  const statusEl = document.getElementById("acc-prof-status");
  statusEl.style.color = "#7dd3fc";
  statusEl.textContent = "Reverted to first-letter monogram.";
  updateAccountUI();
});

document.getElementById("acc-save-profile-btn").addEventListener("click", () => {
  if (!currentAccount) return;
  const key = currentAccount.username.toLowerCase();
  const { accounts } = loadAccountStore();
  currentAccount.bio = document.getElementById("acc-prof-bio-input").value.trim().slice(0, 100);
  accounts[key] = currentAccount;
  saveAccountStore(accounts, key);
  const statusEl = document.getElementById("acc-prof-status");
  statusEl.style.color = "#4ade80";
  statusEl.textContent = "Profile saved!";
  updateAccountUI();
});

document.getElementById("acc-logout-btn").addEventListener("click", () => {
  const { accounts } = loadAccountStore();
  saveAccountStore(accounts, "");
  currentAccount = null;
  updateAccountUI();
  openAccountModal();
});
