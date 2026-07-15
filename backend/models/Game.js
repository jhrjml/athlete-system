const mongoose = require("mongoose");

const gameSchema = new mongoose.Schema({
  gameId: { type: String, unique: true },
  date: { type: String, required: true },
  venue: { type: String, required: true, trim: true },
  homeId: { type: String, required: true },
  awayId: { type: String, required: true },
  status: {
    type: String,
    enum: ["Pending", "Completed"],
    default: "Pending",
  },
  finalScore: { type: String, default: null },
});

gameSchema.pre("save", async function (next) {
  if (!this.gameId) {
    const count = await mongoose.model("Game").countDocuments();
    this.gameId = "G-" + String(100 + count + 1);
  }
  next();
});

module.exports = mongoose.model("Game", gameSchema);
