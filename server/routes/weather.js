const express = require("express");
const fetch = require("node-fetch");
const SearchHistory = require("../models/SearchHistory");
const router = express.Router();

const API_KEY = process.env.OPENWEATHER_API_KEY;
const BASE = "https://api.openweathermap.org/data/2.5";

// GET /api/weather/:city — current weather
router.get("/weather/:city", async (req, res) => {
    try {
        const url = `${BASE}/weather?q=${encodeURIComponent(req.params.city)}&appid=${API_KEY}&units=metric`;
        const r = await fetch(url);
        const data = await r.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/air/:city — air pollution (fetches weather first for lat/lon)
router.get("/air/:city", async (req, res) => {
    try {
        // Get lat/lon from weather API
        const wUrl = `${BASE}/weather?q=${encodeURIComponent(req.params.city)}&appid=${API_KEY}&units=metric`;
        const wRes = await fetch(wUrl);
        const wData = await wRes.json();
        if (!wData.coord) return res.status(404).json({ error: "City not found" });

        const { lat, lon } = wData.coord;
        const aUrl = `${BASE}/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
        const aRes = await fetch(aUrl);
        const aData = await aRes.json();
        res.json(aData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/forecast/:city — 5-day forecast
router.get("/forecast/:city", async (req, res) => {
    try {
        const url = `${BASE}/forecast?q=${encodeURIComponent(req.params.city)}&appid=${API_KEY}&units=metric`;
        const r = await fetch(url);
        const data = await r.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/search — save search to MongoDB
router.post("/search", async (req, res) => {
    try {
        const { city, country, lat, lon, aqi, temp } = req.body;
        const entry = await SearchHistory.create({ city, country, lat, lon, aqi, temp });
        res.json(entry);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/history — get recent searches
router.get("/history", async (req, res) => {
    try {
        const history = await SearchHistory.find().sort({ searchedAt: -1 }).limit(10);
        res.json(history);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
