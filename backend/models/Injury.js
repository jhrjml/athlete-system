const mongoose = require("mongoose");

const injurySchema = new mongoose.Schema({
  date: { type: String, required: true },
  playerName: { type: String, required: true },
  playerId: { type: String, required: true },
  diagnosis: { type: String, required: true, trim: true },
  recovery: { type: String, required: true, trim: true },
  notes: { type: String, default: "" },
});

module.exports = mongoose.model("Injury", injurySchema);
