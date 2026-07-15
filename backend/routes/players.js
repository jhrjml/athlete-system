const router = require("express").Router();
const Player = require("../models/Player");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/players — all roles
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { search, teamId, sort } = req.query;
    let query = {};
    if (search) query.name = { $regex: search, $options: "i" };
    if (teamId) query.teamId = teamId;

    let sortObj = { playerId: 1 };
    if (sort === "name") sortObj = { name: 1 };
    else if (sort === "height") sortObj = { height: -1 };
    else if (sort === "weight") sortObj = { weight: -1 };

    const players = await Player.find(query).sort(sortObj);
    res.json(players);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/players — ADMIN ONLY
// Accepts both "pos" and "position" field names
router.post("/", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { name, age, height, weight, pos, position, teamId } = req.body;
    const posValue = pos || position;
    if (!name || !age || !height || !weight || !posValue || !teamId)
      return res.status(400).json({ error: "All fields required." });
    const player = new Player({
      name,
      age,
      height,
      weight,
      pos: posValue,
      teamId,
    });
    await player.save();
    res.status(201).json(player);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/players/:playerId — ADMIN ONLY
router.delete(
  "/:playerId",
  authMiddleware,
  requireRole("admin"),
  async (req, res) => {
    try {
      await Player.findOneAndDelete({ playerId: req.params.playerId });
      res.json({ message: "Player deleted." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
);

module.exports = router;
