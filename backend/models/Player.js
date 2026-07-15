const mongoose = require("mongoose");

const playerSchema = new mongoose.Schema({
  playerId: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  age: { type: Number, required: true },
  height: { type: Number, required: true },
  weight: { type: Number, required: true },
  pos: {
    type: String,
    enum: ["Guard", "Forward", "Center"],
    required: true,
  },
  teamId: { type: String, required: true },
});

playerSchema.pre("save", async function (next) {
  if (!this.playerId) {
    const count = await mongoose.model("Player").countDocuments();
    this.playerId = "PL-" + String(count + 1).padStart(3, "0");
  }
  next();
});

module.exports = mongoose.model("Player", playerSchema);
