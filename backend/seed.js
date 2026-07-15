require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");
const Team = require("./models/Team");
const Player = require("./models/Player");
const Game = require("./models/Game");

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB");

    await Promise.all([
      User.deleteMany({}),
      Team.deleteMany({}),
      Player.deleteMany({}),
      Game.deleteMany({}),
    ]);
    console.log("🗑️  Cleared existing data");

    // Seed Users - plain text passwords
    await User.insertMany([
      { username: "admin", password: "admin123", role: "admin" },
      { username: "official", password: "official123", role: "official" },
      { username: "coach", password: "user123", role: "team" },
    ]);
    console.log("👤 Seeded 3 users");

    // Seed Teams
    const team1 = new Team({
      name: "Lions",
      coach: "Coach Carter",
      org: "Central High",
    });
    await team1.save();
    const team2 = new Team({
      name: "Tigers",
      coach: "John Smith",
      org: "Westside Prep",
    });
    await team2.save();
    console.log(`🏀 Teams: ${team1.teamId}, ${team2.teamId}`);

    // Seed Players
    const p1 = new Player({
      name: "Michael Jordan",
      age: 21,
      height: 198,
      weight: 98,
      pos: "Guard",
      teamId: team1.teamId,
    });
    await p1.save();
    const p2 = new Player({
      name: "LeBron James",
      age: 22,
      height: 206,
      weight: 113,
      pos: "Forward",
      teamId: team2.teamId,
    });
    await p2.save();
    console.log(`🏃 Players: ${p1.playerId}, ${p2.playerId}`);

    // Seed Game
    const game = new Game({
      date: "2026-06-01",
      venue: "Main Arena",
      homeId: team1.teamId,
      awayId: team2.teamId,
    });
    await game.save();
    console.log(`📅 Game: ${game.gameId}`);

    console.log("\n✅ Seed complete!");
    console.log("   Admin    → admin / admin123");
    console.log("   Official → official / official123");
    console.log("   Coach    → coach / user123");
    mongoose.disconnect();
  } catch (err) {
    console.error("❌ Seed error:", err.message);
    mongoose.disconnect();
    process.exit(1);
  }
}

seed();
