const express = require("express");
const fetch = require("node-fetch");
const nodemailer = require("nodemailer");
const router = express.Router();

const API_KEY = process.env.OPENWEATHER_API_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const BASE = "https://api.openweathermap.org/data/2.5";
const GROQ_BASE = "https://api.groq.com/openai/v1";

/* ── Nodemailer transporter (Gmail SMTP) ── */
const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASS,
    },
});

// POST /api/alert — send AQI alert email
router.post("/alert", async (req, res) => {
    try {
        const { toEmail, userName, city, aqi, aqiLabel, pm25, temp, humidity, wind } = req.body;

        const aqiColor = aqi >= 300 ? "#7C3AED"
            : aqi >= 200 ? "#DC2626"
                : aqi >= 150 ? "#EA580C"
                    : aqi >= 100 ? "#D97706"
                        : "#CA8A04";

        const precautions = aqi >= 200 ? [
            "🚫 Stay indoors completely — air is hazardous",
            "😷 Wear an N95/FFP2 mask if you must go out",
            "🪟 Keep all windows and doors sealed",
            "🌬️ Run an air purifier on the highest setting",
            "💊 Carry your inhaler or rescue medication",
            "🚗 Avoid starting the car or motorcycle",
            "🏃 Cancel all outdoor exercise, even light walking",
            "👶 Keep children and elderly away from windows",
            "💧 Drink plenty of water to flush toxins",
            "🩺 Seek emergency care if you feel chest tightness or difficulty breathing",
        ] : [
            "😷 Wear a mask (N95 preferred) if going outside",
            "⏰ Avoid outdoor activity between 10AM–4PM (peak pollution)",
            "🏃 Cancel outdoor exercise — do indoor workouts instead",
            "🪟 Keep windows closed, use recirculated air",
            "🌬️ Use an air purifier at home if available",
            "👶 Keep children and elderly indoors",
            "🚗 Avoid idling the engine or burning anything outdoors",
            "💧 Stay hydrated — water helps flush airborne particles",
            "👁️ Wear glasses instead of contacts to reduce eye irritation",
            "🩺 If you have asthma or COPD, keep rescue inhaler handy",
        ];

        const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#050810;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:600px;margin:30px auto;background:linear-gradient(145deg,#0a0f1a,#111d32);border:1px solid rgba(255,255,255,0.08);border-radius:20px;overflow:hidden;">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,${aqiColor}22,${aqiColor}11);border-bottom:1px solid ${aqiColor}44;padding:28px 32px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">🫁</div>
      <h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0;letter-spacing:0.04em;">PRANVAAYU BreatheAI</h1>
      <p style="color:rgba(255,255,255,0.5);font-size:13px;margin:4px 0 0;">Air Quality Alert System</p>
    </div>

    <!-- Alert Banner -->
    <div style="background:${aqiColor}22;border-left:4px solid ${aqiColor};margin:24px 32px;padding:16px 20px;border-radius:0 12px 12px 0;">
      <div style="color:${aqiColor};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px;">⚠ Air Quality Alert</div>
      <div style="color:#fff;font-size:18px;font-weight:700;">AQI ${aqi} — ${aqiLabel}</div>
      <div style="color:rgba(255,255,255,0.6);font-size:13px;margin-top:4px;">at ${city}</div>
    </div>

    <!-- Greeting -->
    <div style="padding:0 32px 20px;">
      <p style="color:rgba(255,255,255,0.85);font-size:15px;line-height:1.7;margin:0;">
        Hi ${userName || "there"}, 👋<br><br>
        The <strong style="color:#fff;">Air Quality Index in ${city}</strong> has exceeded the safe threshold of <strong style="color:#fff;">80</strong> and is currently at <strong style="color:${aqiColor};font-size:18px;">${aqi}</strong>.<br><br>
        <strong style="color:#EF4444;">We strongly advise you to stay indoors</strong> and avoid all outdoor physical activities until the air quality improves.
      </p>
    </div>

    <!-- Stats -->
    <div style="margin:0 32px 24px;display:grid;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:18px;gap:12px;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
        ${[
                { label: "PM2.5", value: pm25 != null ? pm25.toFixed(1) + " µg/m³" : "—", icon: "🌫️" },
                { label: "Temperature", value: temp != null ? temp + "°C" : "—", icon: "🌡️" },
                { label: "Humidity", value: humidity != null ? humidity + "%" : "—", icon: "💧" },
                { label: "Wind Speed", value: wind != null ? wind + " m/s" : "—", icon: "💨" },
            ].map(s => `
          <div style="text-align:center;flex:1;min-width:100px;">
            <div style="font-size:22px;">${s.icon}</div>
            <div style="color:rgba(255,255,255,0.45);font-size:10px;text-transform:uppercase;letter-spacing:0.08em;margin-top:4px;">${s.label}</div>
            <div style="color:#fff;font-weight:700;font-size:15px;margin-top:2px;">${s.value}</div>
          </div>
        `).join("")}
      </div>
    </div>

    <!-- Precautions -->
    <div style="margin:0 32px 24px;">
      <h3 style="color:#4ADEAA;font-size:14px;font-weight:700;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.08em;">🛡️ Health Precautions for You</h3>
      ${precautions.map(p => `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
          <div style="color:rgba(255,255,255,0.85);font-size:13px;line-height:1.5;">${p}</div>
        </div>
      `).join("")}
    </div>

    <!-- Footer -->
    <div style="padding:20px 32px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
      <p style="color:rgba(255,255,255,0.3);font-size:11px;margin:0;line-height:1.6;">
        This alert was sent by PRANVAAYU BreatheAI because AQI exceeded 80.<br>
        You'll receive a new alert only after the next 24-hour cooldown.<br>
        Stay safe — breathe clean. 🌿
      </p>
    </div>
  </div>
</body>
</html>`;

        await transporter.sendMail({
            from: `"PRANVAAYU BreatheAI 🫁" <${process.env.GMAIL_USER}>`,
            to: toEmail,
            subject: `⚠️ Air Quality Alert — AQI ${aqi} (${aqiLabel}) in ${city}`,
            html,
        });

        res.json({ success: true });
    } catch (err) {
        console.error("Email error:", err.message);
        res.status(500).json({ error: err.message });
    }
});



// POST /api/chat — Groq AI chatbot with air quality context
router.post("/chat", async (req, res) => {
    try {
        const { messages, context } = req.body;

        const systemPrompt = `You are BreatheAI Assistant — an expert AI for the PRANVAAYU air quality monitoring dashboard.
You help users understand their local air quality, health impacts, weather conditions, and how to stay safe.

${context ? `## Current Real-Time Data for ${context.city || "the user's location"}:
- **AQI:** ${context.aqi ?? "N/A"} (${context.aqiLabel ?? "N/A"})
- **Air Condition:** ${context.condition ?? "N/A"}
- **Temperature:** ${context.temp != null ? context.temp + "°C" : "N/A"}
- **Feels Like:** ${context.feelsLike != null ? context.feelsLike + "°C" : "N/A"}
- **Humidity:** ${context.humidity != null ? context.humidity + "%" : "N/A"}
- **Pressure:** ${context.pressure != null ? context.pressure + " hPa" : "N/A"}
- **Wind Speed:** ${context.wind != null ? context.wind + " m/s" : "N/A"}
- **Visibility:** ${context.visibility != null ? (context.visibility / 1000).toFixed(1) + " km" : "N/A"}
- **Weather:** ${context.weather ?? "N/A"}
- **PM2.5:** ${context.pm25 != null ? context.pm25 + " µg/m³" : "N/A"}
- **PM10:** ${context.pm10 != null ? context.pm10 + " µg/m³" : "N/A"}
- **NO₂:** ${context.no2 != null ? context.no2 + " µg/m³" : "N/A"}
- **SO₂:** ${context.so2 != null ? context.so2 + " µg/m³" : "N/A"}
- **CO:** ${context.co != null ? context.co + " µg/m³" : "N/A"}
- **O₃ (Ozone):** ${context.o3 != null ? context.o3 + " µg/m³" : "N/A"}
- **NH₃ (Ammonia):** ${context.nh3 != null ? context.nh3 + " µg/m³" : "N/A"}
- **Dew Point:** ${context.dewPoint != null ? context.dewPoint + "°C" : "N/A"}
` : "No real-time data available yet."}

Answer concisely and helpfully. Use the data above to give personalized, accurate advice.
If asked whether it's safe to go outside, exercise, or travel — factor in AQI, PM2.5, and weather.
Use simple language but be precise with numbers when asked.`;

        const response = await fetch(`${GROQ_BASE}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${GROQ_API_KEY}`,
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [
                    { role: "system", content: systemPrompt },
                    ...messages,
                ],
                temperature: 0.7,
                max_tokens: 1024,
            }),
        });

        const data = await response.json();
        if (data.error) return res.status(500).json({ error: data.error.message });
        res.json({ reply: data.choices[0].message.content });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});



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

// GET /api/weather/coords/:lat/:lon — current weather by coordinates
router.get("/weather/coords/:lat/:lon", async (req, res) => {
    try {
        const { lat, lon } = req.params;
        const url = `${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
        const r = await fetch(url);
        const data = await r.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/air/coords/:lat/:lon — air pollution by coordinates
router.get("/air/coords/:lat/:lon", async (req, res) => {
    try {
        const { lat, lon } = req.params;
        const url = `${BASE}/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
        const r = await fetch(url);
        const data = await r.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/forecast/coords/:lat/:lon — 5-day forecast by coordinates
router.get("/forecast/coords/:lat/:lon", async (req, res) => {
    try {
        const { lat, lon } = req.params;
        const url = `${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
        const r = await fetch(url);
        const data = await r.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
