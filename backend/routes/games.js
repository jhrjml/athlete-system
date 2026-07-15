const router = require("express").Router();
const Game = require("../models/Game");
const Team = require("../models/Team");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/games
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { status } = req.query;
    let query = {};
    if (status) query.status = status;
    const games = await Game.find(query).sort({ createdAt: -1 });
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/games — ADMIN ONLY
router.post("/", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { date, venue, homeId, awayId } = req.body;
    if (!date || !venue || !homeId || !awayId)
      return res.status(400).json({ error: "All fields required." });
    if (homeId === awayId)
      return res.status(400).json({ error: "A team cannot play itself." });
    const game = new Game({ date, venue, homeId, awayId });
    await game.save();
    res.status(201).json(game);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/games/:gameId/finalize — OFFICIAL ONLY  (frontend uses PUT)
router.put(
  "/:gameId/finalize",
  authMiddleware,
  requireRole("official"),
  finalizeHandler,
);
// PATCH also supported
router.patch(
  "/:gameId/finalize",
  authMiddleware,
  requireRole("official"),
  finalizeHandler,
);

async function finalizeHandler(req, res) {
  try {
    const { finalScore } = req.body;
    if (!finalScore)
      return res.status(400).json({ error: "Final score required." });

    const game = await Game.findOne({ gameId: req.params.gameId });
    if (!game) return res.status(404).json({ error: "Game not found." });
    if (game.status === "Completed")
      return res.status(400).json({ error: "Game already finalized." });

    game.status = "Completed";
    game.finalScore = finalScore;
    await game.save();

    // Update wins/losses
    const scores = finalScore.split("-").map((s) => parseInt(s.trim()));
    if (scores.length === 2 && !isNaN(scores[0]) && !isNaN(scores[1])) {
      if (scores[0] > scores[1]) {
        await Team.findOneAndUpdate(
          { teamId: game.homeId },
          { $inc: { wins: 1 } },
        );
        await Team.findOneAndUpdate(
          { teamId: game.awayId },
          { $inc: { losses: 1 } },
        );
      } else {
        await Team.findOneAndUpdate(
          { teamId: game.awayId },
          { $inc: { wins: 1 } },
        );
        await Team.findOneAndUpdate(
          { teamId: game.homeId },
          { $inc: { losses: 1 } },
        );
      }
    }
    res.json(game);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = router;
