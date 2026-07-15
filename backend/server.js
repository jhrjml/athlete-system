require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");

const app = express();

// ==================== MIDDLEWARE ====================
app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, "../frontend")));

// ==================== API ROUTES ====================
app.use("/api/auth", require("./routes/auth"));
app.use("/api/teams", require("./routes/teams"));
app.use("/api/players", require("./routes/players"));
app.use("/api/games", require("./routes/games"));
app.use("/api/gamestats", require("./routes/gamestats"));
app.use("/api/injuries", require("./routes/injuries"));
app.use("/api/disciplinary", require("./routes/disciplinary"));

// ==================== ROLE PERMISSION REFERENCE (informational) ====================
// admin   → POST /teams, POST /players, POST /games
// official → POST /gamestats, PATCH /games/:id/finalize, POST /disciplinary
// team    → POST /injuries
// ALL     → GET on all endpoints (read access)

// ==================== CONNECT DB & START ====================
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected:", process.env.MONGO_URI);
    app.listen(PORT, () => {
      console.log(`NCBA Server running at http://localhost:${PORT}`);

      console.log(`API Base URL: http://localhost:${PORT}/api`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  });
