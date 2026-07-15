const router = require("express").Router();
const GameStat = require("../models/GameStat");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/gamestats?playerId=xxx — all roles
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { playerId, gameId } = req.query;
    let query = {};
    if (playerId) query.playerId = playerId;
    if (gameId) query.gameId = gameId;
    const stats = await GameStat.find(query).sort({ createdAt: -1 });
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/gamestats/averages — all roles (aggregated per player)
router.get("/averages", authMiddleware, async (req, res) => {
  try {
    const averages = await GameStat.aggregate([
      {
        $group: {
          _id: "$playerId",
          games: { $sum: 1 },
          pts: { $avg: "$pts" },
          reb: { $avg: "$reb" },
          ast: { $avg: "$ast" },
          tov: { $avg: "$tov" },
        },
      },
    ]);
    res.json(averages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/gamestats — OFFICIAL ONLY
router.post("/", authMiddleware, requireRole("official"), async (req, res) => {
  try {
    const { gameId, playerId, pts, reb, ast, stl, blk, tov, fouls } = req.body;
    if (!gameId || !playerId)
      return res.status(400).json({ error: "gameId and playerId required." });
    const stat = new GameStat({
      gameId,
      playerId,
      pts,
      reb,
      ast,
      stl,
      blk,
      tov,
      fouls,
    });
    await stat.save();
    res.status(201).json(stat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
