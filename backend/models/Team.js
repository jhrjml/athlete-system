const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema({
  teamId: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  coach: { type: String, required: true, trim: true },
  org: { type: String, required: true, trim: true },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
});

// Auto-generate teamId
teamSchema.pre("save", async function (next) {
  if (!this.teamId) {
    const count = await mongoose.model("Team").countDocuments();
    this.teamId = "TM-" + String(count + 1).padStart(3, "0");
  }
  next();
});

module.exports = mongoose.model("Team", teamSchema);
