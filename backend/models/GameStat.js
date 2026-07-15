const mongoose = require("mongoose");

const gameStatSchema = new mongoose.Schema({
  gameId: { type: String, required: true },
  playerId: { type: String, required: true },
  pts: { type: Number, default: 0 },
  reb: { type: Number, default: 0 },
  ast: { type: Number, default: 0 },
  stl: { type: Number, default: 0 },
  blk: { type: Number, default: 0 },
  tov: { type: Number, default: 0 },
  fouls: { type: Number, default: 0, max: 6 },
});

module.exports = mongoose.model("GameStat", gameStatSchema);
