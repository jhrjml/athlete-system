const router = require("express").Router();
const Disciplinary = require("../models/Disciplinary");
const Player = require("../models/Player");
const Team = require("../models/Team");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/disciplinary — all roles
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { search, violation } = req.query;
    let query = {};
    if (search) query.playerName = { $regex: search, $options: "i" };
    if (violation) query.violation = violation;
    const records = await Disciplinary.find(query).sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/disciplinary — OFFICIAL ONLY
// Accepts either { playerId, violation, notes } OR { playerName, teamName, violation, notes }
router.post("/", authMiddleware, requireRole("official"), async (req, res) => {
  try {
    const { playerId, playerName, teamName, violation, notes } = req.body;
    if (!violation || !notes)
      return res
        .status(400)
        .json({ error: "violation and notes are required." });

    let resolvedPlayerName = playerName;
    let resolvedTeamName = teamName;

    // If playerId is provided, resolve names from DB
    if (playerId) {
      const player = await Player.findOne({ playerId });
      if (!player) return res.status(404).json({ error: "Player not found." });
      resolvedPlayerName = player.name;
      const team = await Team.findOne({ teamId: player.teamId });
      resolvedTeamName = team ? team.name : "Unassigned";
    }

    if (!resolvedPlayerName) {
      return res
        .status(400)
        .json({ error: "playerName or valid playerId required." });
    }

    const record = new Disciplinary({
      playerId: playerId || null,
      playerName: resolvedPlayerName,
      teamName: resolvedTeamName || "Unassigned",
      violation,
      notes,
    });
    await record.save();
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
