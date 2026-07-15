const mongoose = require("mongoose");

const disciplinarySchema = new mongoose.Schema({
  playerName: { type: String, required: true },
  playerId: { type: String, required: true },
  teamName: { type: String, required: true },
  violation: {
    type: String,
    enum: ["Technical Foul", "Flagrant 1", "Flagrant 2 / Ejection"],
    required: true,
  },
  notes: { type: String, required: true, trim: true },
});

module.exports = mongoose.model("Disciplinary", disciplinarySchema);
