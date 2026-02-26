const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json());

// MongoDB connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ MongoDB connected"))
    .catch(err => console.error("❌ MongoDB connection error:", err.message));

// Routes
app.use("/api", require("./routes/weather"));

// Health check
app.get("/", (req, res) => res.json({ status: "BreatheAI server running", port: PORT }));

app.listen(PORT, () => {
    console.log(`🚀 BreatheAI server running on http://localhost:${PORT}`);
});
