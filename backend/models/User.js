const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "official", "team"], required: true },
});

// Plain text comparison - no hashing
userSchema.methods.comparePassword = function (plain) {
  return this.password === plain;
};

module.exports = mongoose.model("User", userSchema);
