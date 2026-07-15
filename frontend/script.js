// ==================== SYSTEM DATABASE / STATE ====================
let DB = {
  teams: [],
  players: [],
  games: [],
  gameStats: [],
  injuries: [],
  disciplinary: [],
};

let loggedInUser = null;

// ==================== SYSTEM CONFIG ====================
const API_URL = "http://localhost:5000/api";

const RBAC_ROUTES = {
  admin: [
    { id: "admin-dashboard", label: "Master Dashboard" },
    { id: "admin-teams", label: "Team Registry" },
    { id: "admin-players", label: "Athlete Profiles" },
    { id: "admin-schedules", label: "Game Scheduling" },
  ],
  official: [
    { id: "official-live", label: "Live Game Stats" },
    { id: "official-disciplinary", label: "Disciplinary Log" },
  ],
  team: [
    { id: "team-portal", label: "Coach Analytics" },
    { id: "team-injuries", label: "Medical Tracker" },
  ],
};

// ==================== AUTH HELPERS ====================
function getAuthHeaders() {
  const token = localStorage.getItem("ncba_token");
  return {
    "Content-Type": "application/json",
    Authorization: token ? `Bearer ${token}` : "",
  };
}

async function apiFetch(endpoint, method = "GET", body = null) {
  const opts = { method, headers: getAuthHeaders() };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_URL}${endpoint}`, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || "Request failed");
  return data;
}

// ==================== UTILITIES ====================
function showToast(msg, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerText = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function togglePassword(id) {
  const input = document.getElementById(id);
  if (!input) return;
  const btn = input.nextElementSibling;
  input.type = input.type === "password" ? "text" : "password";
  if (btn) btn.innerText = input.type === "password" ? "Show" : "Hide";
}

function toggleMobileSidebar(open) {
  document.getElementById("app-sidebar").classList.toggle("open", open);
  document.getElementById("sidebar-overlay").classList.toggle("active", open);
}

function getTeamId(t) {
  return t.teamId || t._id;
}
function getPlayerId(p) {
  return p.playerId || p._id;
}
function getGameId(g) {
  return g.gameId || g._id;
}
function fmtDate(d) {
  return d ? d.toString().split("T")[0] : "N/A";
}

// Get the currently active section label
function getActiveSection() {
  const activeBtn = document.querySelector(".nav-btn.active");
  return activeBtn ? activeBtn.innerText : null;
}

// ==================== MODAL: PLAYER STATS ====================
async function viewPlayerStats(playerId) {
  try {
    const stats = await apiFetch(`/gamestats?playerId=${playerId}`);
    const player = DB.players.find((p) => getPlayerId(p) === playerId);

    document.getElementById("modal-player-name").innerText =
      `${player ? player.name : playerId} — Complete Match Statistics History`;

    const tbody = document.querySelector("#modalStatsTable tbody");
    if (!stats.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#7f8c8d;">No game statistics found for this player.</td></tr>`;
    } else {
      tbody.innerHTML = stats
        .map(
          (s) => `
        <tr>
          <td><strong>${s.gameId || "N/A"}</strong></td>
          <td>${s.pts}</td><td>${s.reb}</td><td>${s.ast}</td>
          <td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td><td>${s.fouls}</td>
        </tr>`,
        )
        .join("");
    }
    document.getElementById("stats-modal").style.display = "flex";
  } catch (err) {
    showToast("Could not load stats: " + err.message, "error");
  }
}

function closePlayerStatsModal() {
  document.getElementById("stats-modal").style.display = "none";
}

// ==================== AUTHENTICATION ====================
document
  .getElementById("loginForm")
  .addEventListener("submit", async function (e) {
    e.preventDefault();
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;

    try {
      const data = await apiFetch("/auth/login", "POST", {
        username,
        password,
      });
      loggedInUser = data.user || { username: data.username, role: data.role };
      localStorage.setItem("ncba_token", data.token);
      localStorage.setItem("ncba_user", JSON.stringify(loggedInUser));

      document.getElementById("auth-container").style.display = "none";
      document.getElementById("app-container").style.display = "flex";
      showToast(`Welcome, ${loggedInUser.username}!`);
      await initSystem();
      this.reset();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

function logout() {
  loggedInUser = null;
  localStorage.removeItem("ncba_token");
  localStorage.removeItem("ncba_user");
  localStorage.removeItem("ncba_section");
  document.getElementById("app-container").style.display = "none";
  document.getElementById("auth-container").style.display = "flex";
  toggleMobileSidebar(false);
  showToast("Logged out successfully.");
}

// ==================== INITIALIZATION ====================
async function initSystem() {
  // Remember which section is currently active before rebuilding nav
  const currentSection = getActiveSection();
  await fetchSystemData();
  buildNavigation(currentSection);
  refreshAllDropdowns();
  refreshAllTables();
  updateAdminDash();
}

async function fetchSystemData() {
  try {
    const [teams, players, games, gameStats, injuries, disciplinary] =
      await Promise.all([
        apiFetch("/teams"),
        apiFetch("/players"),
        apiFetch("/games"),
        apiFetch("/gamestats"),
        apiFetch("/injuries"),
        apiFetch("/disciplinary"),
      ]);
    DB.teams = teams;
    DB.players = players;
    DB.games = games;
    DB.gameStats = gameStats;
    DB.injuries = injuries;
    DB.disciplinary = disciplinary;
  } catch (err) {
    showToast("Error syncing data: " + err.message, "error");
  }
}

// FIX 1: buildNavigation now accepts a "stayOn" label so after
// data refresh it restores the same page instead of jumping to page 1
function buildNavigation(stayOn = null) {
  const nav = document.getElementById("dynamic-nav");
  nav.innerHTML = "";
  const role = loggedInUser.role;
  if (!RBAC_ROUTES[role]) return;

  let firstBtn = null;
  let targetBtn = null;

  RBAC_ROUTES[role].forEach((route, idx) => {
    const btn = document.createElement("button");
    btn.className = "nav-btn";
    btn.innerText = route.label;
    btn.onclick = () => {
      document
        .querySelectorAll(".nav-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document
        .querySelectorAll(".section")
        .forEach((s) => s.classList.remove("active"));
      document.getElementById(route.id).classList.add("active");
      toggleMobileSidebar(false);
      localStorage.setItem("ncba_section", route.label);
    };
    nav.appendChild(btn);
    if (idx === 0) firstBtn = btn;
    if (route.label === stayOn) targetBtn = btn;
  });

  // Click the previously active section, or fallback to first
  if (targetBtn) targetBtn.click();
  else if (firstBtn) firstBtn.click();
}

// ==================== DROPDOWNS ====================
function refreshAllDropdowns() {
  // Team dropdowns (generic — schedule home/away handled separately)
  let teamOpts = '<option value="" disabled selected>Select Team...</option>';
  DB.teams.forEach(
    (t) => (teamOpts += `<option value="${getTeamId(t)}">${t.name}</option>`),
  );
  document
    .querySelectorAll(".team-dropdown")
    .forEach((el) => (el.innerHTML = teamOpts));

  // Team filter for players page
  let filterTeamOpts = '<option value="">All Teams</option>';
  DB.teams.forEach(
    (t) =>
      (filterTeamOpts += `<option value="${getTeamId(t)}">${t.name}</option>`),
  );
  const pTeamFilterEl = document.getElementById("pTeamFilter");
  if (pTeamFilterEl) pTeamFilterEl.innerHTML = filterTeamOpts;

  // Player dropdowns
  let playerOpts =
    '<option value="" disabled selected>Select Player...</option>';
  DB.players.forEach((p) => {
    const team = DB.teams.find((t) => getTeamId(t) === p.teamId);
    playerOpts += `<option value="${getPlayerId(p)}">${p.name} (${team ? team.name : "Unassigned"})</option>`;
  });
  document
    .querySelectorAll(".player-dropdown")
    .forEach((el) => (el.innerHTML = playerOpts));

  // FIX 3 & 4: Game dropdowns — only show games where NOT all players have stats entered
  refreshGameDropdowns();

  // FIX 2: Home/away team dropdowns — keep them in sync to exclude each other
  setupHomeAwayDropdowns();
}

// Stats dropdown: hides game when all players have stats entered
// Finalize dropdown: shows all pending games, disappears only after final score is locked
function refreshGameDropdowns() {
  const pendingGames = DB.games.filter((g) => g.status === "Pending");

  // --- Stats dropdown (sGameSelect): hide games where all players are already logged ---
  const gamesWithRemainingPlayers = pendingGames.filter((g) => {
    const gid = getGameId(g);
    const allPlayers = [
      ...DB.players.filter((p) => p.teamId === g.homeId),
      ...DB.players.filter((p) => p.teamId === g.awayId),
    ];
    if (allPlayers.length === 0) return true;
    return allPlayers.some(
      (p) =>
        !DB.gameStats.find(
          (s) => s.gameId === gid && s.playerId === getPlayerId(p),
        ),
    );
  });

  let statsOpts = '<option value="" disabled selected>Select Game...</option>';
  gamesWithRemainingPlayers.forEach((g) => {
    const home =
      DB.teams.find((t) => getTeamId(t) === g.homeId)?.name || "Unknown";
    const away =
      DB.teams.find((t) => getTeamId(t) === g.awayId)?.name || "Unknown";
    statsOpts += `<option value="${getGameId(g)}">${g.gameId || getGameId(g)}: ${home} vs ${away}</option>`;
  });
  const sGameSelect = document.getElementById("sGameSelect");
  if (sGameSelect) sGameSelect.innerHTML = statsOpts;

  // --- Finalize dropdown (fGameSelect): show ALL pending games ---
  let finalizeOpts =
    '<option value="" disabled selected>Select Game...</option>';
  pendingGames.forEach((g) => {
    const home =
      DB.teams.find((t) => getTeamId(t) === g.homeId)?.name || "Unknown";
    const away =
      DB.teams.find((t) => getTeamId(t) === g.awayId)?.name || "Unknown";
    finalizeOpts += `<option value="${getGameId(g)}">${g.gameId || getGameId(g)}: ${home} vs ${away}</option>`;
  });
  const fGameSelect = document.getElementById("fGameSelect");
  if (fGameSelect) fGameSelect.innerHTML = finalizeOpts;
}

// FIX 2: When home team is selected, remove it from away options and vice versa
function setupHomeAwayDropdowns() {
  const homeEl = document.getElementById("gHome");
  const awayEl = document.getElementById("gAway");
  if (!homeEl || !awayEl) return;

  function buildTeamOptions(excludeId) {
    let opts = '<option value="" disabled selected>Select Team...</option>';
    DB.teams.forEach((t) => {
      if (getTeamId(t) !== excludeId) {
        opts += `<option value="${getTeamId(t)}">${t.name}</option>`;
      }
    });
    return opts;
  }

  // Initial render — no exclusions
  homeEl.innerHTML = buildTeamOptions(null);
  awayEl.innerHTML = buildTeamOptions(null);

  // When home changes, rebuild away without home's selection
  homeEl.addEventListener("change", () => {
    const selectedAway = awayEl.value;
    awayEl.innerHTML = buildTeamOptions(homeEl.value);
    // Re-select away if it was already chosen and isn't the same as home
    if (selectedAway && selectedAway !== homeEl.value)
      awayEl.value = selectedAway;
  });

  // When away changes, rebuild home without away's selection
  awayEl.addEventListener("change", () => {
    const selectedHome = homeEl.value;
    homeEl.innerHTML = buildTeamOptions(awayEl.value);
    // Re-select home if it was already chosen and isn't the same as away
    if (selectedHome && selectedHome !== awayEl.value)
      homeEl.value = selectedHome;
  });
}

// ==================== TABLES ====================
function refreshAllTables() {
  // ---- Teams Table ----
  const tSearch =
    document.getElementById("tSearchInput")?.value.toLowerCase() || "";
  const filteredTeams = DB.teams.filter(
    (t) =>
      t.name.toLowerCase().includes(tSearch) ||
      t.coach.toLowerCase().includes(tSearch),
  );
  const tBody = document.querySelector("#teamTable tbody");
  if (tBody) {
    tBody.innerHTML = filteredTeams
      .map(
        (t) =>
          `<tr><td>${t.teamId || "N/A"}</td><td>${t.name}</td><td>${t.coach}</td><td>${t.org || t.organization || "N/A"}</td></tr>`,
      )
      .join("");
  }

  // ---- Players Table ----
  const pSearch =
    document.getElementById("pSearchInput")?.value.toLowerCase() || "";
  const pTeamFilter = document.getElementById("pTeamFilter")?.value || "";
  const pSort = document.getElementById("pSortSelect")?.value || "id";

  let filteredPlayers = DB.players.filter(
    (p) =>
      p.name.toLowerCase().includes(pSearch) &&
      (!pTeamFilter || p.teamId === pTeamFilter),
  );
  if (pSort === "name")
    filteredPlayers.sort((a, b) => a.name.localeCompare(b.name));
  else if (pSort === "height")
    filteredPlayers.sort((a, b) => b.height - a.height);
  else if (pSort === "weight")
    filteredPlayers.sort((a, b) => b.weight - a.weight);

  const pBody = document.querySelector("#playerTable tbody");
  if (pBody) {
    pBody.innerHTML = filteredPlayers
      .map((p) => {
        const teamName =
          DB.teams.find((t) => getTeamId(t) === p.teamId)?.name || "Unassigned";
        return `<tr><td>${p.playerId || "N/A"}</td><td>${p.name}</td><td>${p.pos || p.position}</td><td>${teamName}</td><td>${p.height}cm / ${p.weight}kg</td></tr>`;
      })
      .join("");
  }

  // ---- Schedule Table ----
  const gStatusFilter = document.getElementById("gStatusFilter")?.value || "";
  const filteredGames = DB.games.filter(
    (g) => !gStatusFilter || g.status === gStatusFilter,
  );
  const sBody = document.querySelector("#scheduleTable tbody");
  if (sBody) {
    sBody.innerHTML = filteredGames
      .map((g) => {
        const home =
          DB.teams.find((t) => getTeamId(t) === g.homeId)?.name || "Unknown";
        const away =
          DB.teams.find((t) => getTeamId(t) === g.awayId)?.name || "Unknown";
        const statusHtml =
          g.status === "Completed"
            ? `<span class="badge badge-completed">${g.finalScore}</span>`
            : `<span class="badge badge-pending">Pending</span>`;
        return `<tr><td>${g.gameId || "N/A"}</td><td>${fmtDate(g.date)}</td><td>${g.venue}</td><td>${home} vs ${away}</td><td>${statusHtml}</td></tr>`;
      })
      .join("");
  }

  // ---- Standings ----
  const sortedTeams = [...DB.teams].sort((a, b) => {
    const pctA = a.wins + a.losses === 0 ? 0 : a.wins / (a.wins + a.losses);
    const pctB = b.wins + b.losses === 0 ? 0 : b.wins / (b.wins + b.losses);
    return pctB - pctA;
  });
  const standBody = document.querySelector("#standingsTable tbody");
  if (standBody) {
    standBody.innerHTML = sortedTeams
      .map((t) => {
        const total = (t.wins || 0) + (t.losses || 0);
        const pct = total === 0 ? "0.000" : ((t.wins || 0) / total).toFixed(3);
        return `<tr><td>${t.name}</td><td>${t.wins || 0}</td><td>${t.losses || 0}</td><td>${pct}</td></tr>`;
      })
      .join("");
  }

  // ---- Player Averages ----
  const avgs = DB.players
    .map((p) => {
      const pid = getPlayerId(p);
      const stats = DB.gameStats.filter((s) => s.playerId === pid);
      const g = stats.length || 1;
      return {
        ...p,
        pts: (
          stats.reduce((s, x) => s + (parseInt(x.pts) || 0), 0) / g
        ).toFixed(1),
        reb: (
          stats.reduce((s, x) => s + (parseInt(x.reb) || 0), 0) / g
        ).toFixed(1),
        ast: (
          stats.reduce((s, x) => s + (parseInt(x.ast) || 0), 0) / g
        ).toFixed(1),
      };
    })
    .sort((a, b) => b.pts - a.pts);

  const avgBody = document.querySelector("#averagesTable tbody");
  if (avgBody) {
    avgBody.innerHTML = avgs
      .map((p) => {
        const teamName =
          DB.teams.find((t) => getTeamId(t) === p.teamId)?.name || "Unassigned";
        return `<tr><td>${p.name}</td><td>${teamName}</td><td>${p.pts}</td><td>${p.reb}</td><td>${p.ast}</td></tr>`;
      })
      .join("");
  }

  // ---- Coach Analytics ----
  const coachSearch =
    document.getElementById("coachSearchInput")?.value.toLowerCase() || "";
  const coachSort = document.getElementById("coachSortSelect")?.value || "name";
  let coachPlayers = DB.players.filter((p) =>
    p.name.toLowerCase().includes(coachSearch),
  );
  if (coachSort === "name")
    coachPlayers.sort((a, b) => a.name.localeCompare(b.name));
  else if (coachSort === "team") {
    coachPlayers.sort((a, b) => {
      const tA = DB.teams.find((t) => getTeamId(t) === a.teamId)?.name || "";
      const tB = DB.teams.find((t) => getTeamId(t) === b.teamId)?.name || "";
      return tA.localeCompare(tB);
    });
  } else if (coachSort === "pos")
    coachPlayers.sort((a, b) => (a.pos || "").localeCompare(b.pos || ""));

  const analyticsBody = document.querySelector("#analyticsTable tbody");
  if (analyticsBody) {
    analyticsBody.innerHTML = coachPlayers
      .map((p) => {
        const teamName =
          DB.teams.find((t) => getTeamId(t) === p.teamId)?.name || "Unassigned";
        return `<tr>
        <td><strong>${p.name}</strong></td>
        <td>${teamName}</td>
        <td><span style="color:#64748b;font-weight:600;">${p.pos || p.position}</span></td>
        <td><button type="button" class="submit-btn" style="padding:6px 14px;font-size:0.8rem;" onclick="viewPlayerStats('${getPlayerId(p)}')">View Performance Logs</button></td>
      </tr>`;
      })
      .join("");
  }

  // ---- Disciplinary ----
  const dSearch =
    document.getElementById("dSearchInput")?.value.toLowerCase() || "";
  const dViolation = document.getElementById("dViolationFilter")?.value || "";
  const filteredDisc = DB.disciplinary.filter(
    (d) =>
      (d.playerName || "").toLowerCase().includes(dSearch) &&
      (!dViolation || d.violation === dViolation),
  );
  const dBody = document.querySelector("#disciplinaryTable tbody");
  if (dBody) {
    dBody.innerHTML = filteredDisc
      .map(
        (d) =>
          `<tr><td>${d.playerName}</td><td>${d.teamName}</td><td>${d.violation}</td><td>${d.notes || ""}</td></tr>`,
      )
      .join("");
  }

  // ---- Injuries ----
  const iSearch =
    document.getElementById("iSearchInput")?.value.toLowerCase() || "";
  const filteredInjuries = DB.injuries.filter((i) =>
    (i.playerName || "").toLowerCase().includes(iSearch),
  );
  const iBody = document.querySelector("#injuryTable tbody");
  if (iBody) {
    iBody.innerHTML = filteredInjuries
      .map(
        (i) =>
          `<tr><td>${fmtDate(i.date)}</td><td>${i.playerName}</td><td>${i.diagnosis}</td><td>${i.recovery || "N/A"}</td><td>${i.notes || ""}</td></tr>`,
      )
      .join("");
  }
}

function updateAdminDash() {
  const dp = document.getElementById("dash-players");
  const dt = document.getElementById("dash-teams");
  const dg = document.getElementById("dash-games");
  const crc = document.getElementById("coach-roster-count");
  if (dp) dp.innerText = DB.players.length;
  if (dt) dt.innerText = DB.teams.length;
  if (dg) dg.innerText = DB.games.length;
  if (crc) crc.innerText = DB.players.length;
}

// ==================== LIVE STATS: GAME → TEAM → PLAYER CASCADE ====================
document.getElementById("sGameSelect")?.addEventListener("change", (e) => {
  const gameId = e.target.value;
  const game = DB.games.find((g) => getGameId(g) === gameId);
  const teamSelect = document.getElementById("sTeamSelect");
  if (!game || !teamSelect) return;

  const t1 = DB.teams.find((t) => getTeamId(t) === game.homeId);
  const t2 = DB.teams.find((t) => getTeamId(t) === game.awayId);

  teamSelect.innerHTML = `<option value="" disabled selected>Select Team...</option>
    ${t1 ? `<option value="${getTeamId(t1)}">${t1.name}</option>` : ""}
    ${t2 ? `<option value="${getTeamId(t2)}">${t2.name}</option>` : ""}`;
  teamSelect.disabled = false;

  // Reset player dropdown
  const pSelect = document.getElementById("sPlayerSelect");
  if (pSelect) {
    pSelect.innerHTML =
      '<option value="" disabled selected>Select Team First</option>';
    pSelect.disabled = true;
  }
});

document.getElementById("sTeamSelect")?.addEventListener("change", (e) => {
  const teamId = e.target.value;
  const gameId = document.getElementById("sGameSelect").value;

  // FIX 3: Exclude players who already have stats for this game
  const alreadyLogged = DB.gameStats
    .filter((s) => s.gameId === gameId)
    .map((s) => s.playerId);

  const roster = DB.players.filter(
    (p) => p.teamId === teamId && !alreadyLogged.includes(getPlayerId(p)),
  );

  const pSelect = document.getElementById("sPlayerSelect");
  if (pSelect) {
    if (roster.length === 0) {
      pSelect.innerHTML =
        '<option value="" disabled selected>All players logged</option>';
      pSelect.disabled = true;
    } else {
      pSelect.innerHTML =
        '<option value="" disabled selected>Select Player...</option>' +
        roster
          .map((p) => `<option value="${getPlayerId(p)}">${p.name}</option>`)
          .join("");
      pSelect.disabled = false;
    }
  }
});

// ==================== FORM SUBMISSIONS ====================

// Register Team — ADMIN ONLY
document
  .getElementById("teamForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      await apiFetch("/teams", "POST", {
        name: document.getElementById("tName").value,
        coach: document.getElementById("tCoach").value,
        org: document.getElementById("tOrg").value,
      });
      showToast("Organization registered successfully!");
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// Register Player — ADMIN ONLY
document
  .getElementById("playerForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      await apiFetch("/players", "POST", {
        name: document.getElementById("pName").value,
        age: parseInt(document.getElementById("pAge").value),
        height: parseInt(document.getElementById("pHeight").value),
        weight: parseInt(document.getElementById("pWeight").value),
        pos: document.getElementById("pPosition").value,
        teamId: document.getElementById("pTeam").value,
      });
      showToast("Athlete profile created.");
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// Schedule Game — ADMIN ONLY
document
  .getElementById("scheduleForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      await apiFetch("/games", "POST", {
        date: document.getElementById("gDate").value,
        venue: document.getElementById("gVenue").value,
        homeId: document.getElementById("gHome").value,
        awayId: document.getElementById("gAway").value,
      });
      showToast("Official Match Scheduled.");
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// Log Game Stats — OFFICIAL ONLY
document
  .getElementById("statsForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    const gameId = document.getElementById("sGameSelect").value;
    const teamId = document.getElementById("sTeamSelect").value;

    try {
      await apiFetch("/gamestats", "POST", {
        gameId,
        playerId: document.getElementById("sPlayerSelect").value,
        pts: parseInt(document.getElementById("sPts").value) || 0,
        reb: parseInt(document.getElementById("sReb").value) || 0,
        ast: parseInt(document.getElementById("sAst").value) || 0,
        stl: parseInt(document.getElementById("sStl").value) || 0,
        blk: parseInt(document.getElementById("sBlk").value) || 0,
        tov: parseInt(document.getElementById("sTov").value) || 0,
        fouls: parseInt(document.getElementById("sFouls").value) || 0,
      });
      showToast("Player GameStats committed to database.");

      // Partial reset — keep game and team selected, only reset stat fields
      document.getElementById("sPts").value = 0;
      document.getElementById("sReb").value = 0;
      document.getElementById("sAst").value = 0;
      document.getElementById("sStl").value = 0;
      document.getElementById("sBlk").value = 0;
      document.getElementById("sTov").value = 0;
      document.getElementById("sFouls").value = 0;

      // Refresh data then re-trigger the team dropdown to refresh player list
      await fetchSystemData();
      refreshGameDropdowns();

      // FIX 3: Re-trigger team change to rebuild player list excluding just-logged player
      const teamSelect = document.getElementById("sTeamSelect");
      teamSelect.dispatchEvent(new Event("change"));
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// Finalize Game — OFFICIAL ONLY
document
  .getElementById("finalizeForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    const gameId = document.getElementById("fGameSelect").value;
    try {
      await apiFetch(`/games/${gameId}/finalize`, "PUT", {
        finalScore: document.getElementById("fScore").value,
      });
      showToast(`Game ${gameId} Finalized.`);
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// Log Disciplinary Incident — OFFICIAL ONLY
document
  .getElementById("disciplinaryForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    const playerId = document.getElementById("dPlayer").value;
    const playerObj = DB.players.find((p) => getPlayerId(p) === playerId);
    const teamObj = DB.teams.find((t) => getTeamId(t) === playerObj?.teamId);

    try {
      await apiFetch("/disciplinary", "POST", {
        playerId,
        playerName: playerObj?.name || "Unknown",
        teamName: teamObj?.name || "Unassigned",
        violation: document.getElementById("dType").value,
        notes: document.getElementById("dNotes").value,
      });
      showToast(`Incident logged for ${playerObj?.name || "player"}.`, "error");
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// File Injury Report — TEAM (COACH) ONLY
document
  .getElementById("injuryForm")
  ?.addEventListener("submit", async function (e) {
    e.preventDefault();
    const playerId = document.getElementById("iPlayer").value;
    const playerObj = DB.players.find((p) => getPlayerId(p) === playerId);

    try {
      await apiFetch("/injuries", "POST", {
        playerId,
        playerName: playerObj?.name || "Unknown",
        date: document.getElementById("iDate").value,
        diagnosis: document.getElementById("iType").value,
        recovery: document.getElementById("iRecovery").value,
        notes: document.getElementById("iNotes").value,
      });
      showToast(`Medical Report Filed for ${playerObj?.name || "player"}.`);
      this.reset();
      await initSystem();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

// ==================== AUTO SESSION RESTORE ON PAGE LOAD ====================
(async function restoreSession() {
  const token = localStorage.getItem("ncba_token");
  const savedUser = localStorage.getItem("ncba_user");
  const savedSection = localStorage.getItem("ncba_section");

  if (!token || !savedUser) return;

  try {
    const res = await fetch(`${API_URL}/teams`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      localStorage.removeItem("ncba_token");
      localStorage.removeItem("ncba_user");
      localStorage.removeItem("ncba_section");
      return;
    }

    loggedInUser = JSON.parse(savedUser);
    document.getElementById("auth-container").style.display = "none";
    document.getElementById("app-container").style.display = "flex";
    await initSystem();

    // Restore last visited section
    if (savedSection) {
      const btn = [...document.querySelectorAll(".nav-btn")].find(
        (b) => b.innerText === savedSection,
      );
      if (btn) btn.click();
    }
  } catch (err) {
    localStorage.removeItem("ncba_token");
    localStorage.removeItem("ncba_user");
    localStorage.removeItem("ncba_section");
  }
})();
