const router = require("express").Router();
const Team = require("../models/Team");
const { authMiddleware, requireRole } = require("../middleware/auth");

// GET /api/teams — all authenticated roles
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};
    if (search) {
      query = {
        $or: [
          { name: { $regex: search, $options: "i" } },
          { coach: { $regex: search, $options: "i" } },
        ],
      };
    }
    const teams = await Team.find(query).sort({ createdAt: 1 });
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/teams — ADMIN ONLY
// Accepts both "org" and "organization" for flexibility
router.post("/", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { name, coach, org, organization } = req.body;
    const orgValue = org || organization;
    if (!name || !coach || !orgValue)
      return res
        .status(400)
        .json({ error: "name, coach, and org are required." });
    const team = new Team({ name, coach, org: orgValue });
    await team.save();
    res.status(201).json(team);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/teams/:teamId — ADMIN ONLY
router.delete(
  "/:teamId",
  authMiddleware,
  requireRole("admin"),
  async (req, res) => {
    try {
      await Team.findOneAndDelete({ teamId: req.params.teamId });
      res.json({ message: "Team deleted." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
);

module.exports = router;
