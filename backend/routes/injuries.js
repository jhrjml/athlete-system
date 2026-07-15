const router = require("express").Router();
const Injury = require("../models/Injury");
const Player = require("../models/Player");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/injuries — all roles
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};
    if (search) query.playerName = { $regex: search, $options: "i" };
    const injuries = await Injury.find(query).sort({ createdAt: -1 });
    res.json(injuries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/injuries — TEAM (COACH) ONLY
// Accepts either { playerId, date, diagnosis, recovery, notes }
// OR { playerName, date, diagnosis, recovery, notes }
router.post("/", authMiddleware, requireRole("team"), async (req, res) => {
  try {
    const { playerId, playerName, date, diagnosis, recovery, notes } = req.body;
    if (!date || !diagnosis || !recovery)
      return res
        .status(400)
        .json({ error: "date, diagnosis, and recovery are required." });

    let resolvedName = playerName;
    let resolvedId = playerId;

    if (playerId && !playerName) {
      const player = await Player.findOne({ playerId });
      if (!player) return res.status(404).json({ error: "Player not found." });
      resolvedName = player.name;
    }

    if (!resolvedName) {
      return res
        .status(400)
        .json({ error: "playerName or valid playerId required." });
    }

    const injury = new Injury({
      playerId: resolvedId || "N/A",
      playerName: resolvedName,
      date,
      diagnosis,
      recovery,
      notes: notes || "",
    });
    await injury.save();
    res.status(201).json(injury);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
