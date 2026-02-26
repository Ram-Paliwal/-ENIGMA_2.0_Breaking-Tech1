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
        const { toEmail, userName, city, aqi, aqiLabel, pm25, temp, humidity, wind, healthProfile } = req.body;

        const hp = healthProfile || {};
        const hasRespiratoryConditions = hp.respiratoryConditions && hp.respiratoryConditions.length > 0;
        const displayName = hp.name || userName || "there";

        const aqiColor = aqi >= 300 ? "#7C3AED"
            : aqi >= 200 ? "#DC2626"
                : aqi >= 150 ? "#EA580C"
                    : aqi >= 100 ? "#D97706"
                        : "#CA8A04";

        let html, subject;

        if (hasRespiratoryConditions) {
            /* ══════════════════════════════════════════════════════════
               CRITICAL / HIGH-RISK EMAIL — for users with respiratory conditions
               ══════════════════════════════════════════════════════════ */

            const conditionsList = hp.respiratoryConditions.join(", ");

            // Condition-specific warnings
            const conditionWarnings = hp.respiratoryConditions.map(c => {
                const cl = c.toLowerCase();
                if (cl.includes("asthma")) return { icon: "🫁", title: "Asthma Alert", text: "High PM2.5 can trigger severe bronchospasm. Keep your rescue inhaler (salbutamol/albuterol) within arm's reach at ALL times. Pre-medicate if prescribed." };
                if (cl.includes("copd")) return { icon: "🔴", title: "COPD Alert", text: "Polluted air dramatically worsens airflow obstruction. Use your bronchodilator before any movement. Pursed-lip breathing helps. Call your pulmonologist if SpO₂ drops below 90%." };
                if (cl.includes("bronchitis")) return { icon: "🫁", title: "Bronchitis Alert", text: "Irritant particles inflame your already-sensitive bronchial tubes. Avoid cold air, smoke, and strong odors. Use a steam inhaler or humidifier to soothe airways." };
                if (cl.includes("emphysema")) return { icon: "💨", title: "Emphysema Alert", text: "Your reduced lung capacity makes pollution far more dangerous. Limit all physical exertion. Use supplemental oxygen if prescribed. Stay in a filtered environment." };
                if (cl.includes("fibrosis")) return { icon: "🫁", title: "Pulmonary Fibrosis Alert", text: "Scarred lung tissue cannot filter particles effectively. Absolute rest is essential. Monitor oxygen saturation continuously. Report any SpO₂ below 88%." };
                if (cl.includes("apnea")) return { icon: "😴", title: "Sleep Apnea Alert", text: "Air pollution worsens sleep-disordered breathing and increases apnea events. Use your CPAP machine with a filtered air supply. Avoid sedatives." };
                if (cl.includes("tuberculosis")) return { icon: "🦠", title: "TB Alert", text: "Pollution weakens already-compromised lungs. Strictly avoid crowded areas. Maintain your TB medication schedule without interruption." };
                if (cl.includes("rhinitis") || cl.includes("allergy")) return { icon: "🤧", title: "Allergic Rhinitis Alert", text: "Pollutants amplify allergic reactions. Take antihistamines preemptively. Use saline nasal spray to flush irritants. Keep windows sealed." };
                if (cl.includes("sinusitis")) return { icon: "🤧", title: "Sinusitis Alert", text: "Air pollution inflames nasal passages further. Use nasal corticosteroid sprays as prescribed. Steam inhalation can relieve congestion." };
                if (cl.includes("pneumonia")) return { icon: "🫁", title: "Pneumonia Risk Alert", text: "Your history of pneumonia makes you highly susceptible to respiratory infections in polluted air. Wear N95 mask and monitor for fever or worsening cough." };
                return { icon: "⚠️", title: `${c} Alert`, text: `Your condition "${c}" may be aggravated by poor air quality. Take extra precautions, use prescribed medications, and avoid all outdoor exposure.` };
            });

            // SpO2/BPM warnings
            const spo2Warning = hp.spo2 && hp.spo2 < 95
                ? `<div style="background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.3);border-radius:10px;padding:12px 16px;margin-bottom:12px;">
                    <div style="color:#EF4444;font-weight:700;font-size:13px;">⚠️ LOW SpO₂ DETECTED: ${hp.spo2}%</div>
                    <div style="color:rgba(255,255,255,0.7);font-size:12px;margin-top:4px;">Normal range is 95-100%. Your level of ${hp.spo2}% combined with current air quality is concerning. Monitor closely and seek medical attention if it drops further.</div>
                   </div>`
                : '';
            const bpmWarning = hp.bpm && (hp.bpm > 100 || hp.bpm < 60)
                ? `<div style="background:rgba(251,191,36,0.12);border:1px solid rgba(251,191,36,0.25);border-radius:10px;padding:12px 16px;margin-bottom:12px;">
                    <div style="color:#FBBF24;font-weight:700;font-size:13px;">💛 Heart Rate Note: ${hp.bpm} BPM</div>
                    <div style="color:rgba(255,255,255,0.7);font-size:12px;margin-top:4px;">${hp.bpm > 100 ? 'Your elevated heart rate means your body is already under stress. Avoid any physical exertion in polluted air.' : 'Your lower heart rate requires monitoring. Polluted air can further reduce oxygen delivery. Stay rested.'}</div>
                   </div>`
                : '';

            subject = `🚨 CRITICAL Health Alert — AQI ${aqi} in ${city} | ${conditionsList}`;

            html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#050810;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:600px;margin:30px auto;background:linear-gradient(145deg,#0a0f1a,#111d32);border:1px solid rgba(239,68,68,0.25);border-radius:20px;overflow:hidden;">

    <!-- CRITICAL Header -->
    <div style="background:linear-gradient(135deg,rgba(239,68,68,0.2),rgba(220,38,38,0.1));border-bottom:2px solid rgba(239,68,68,0.4);padding:28px 32px;text-align:center;">
      <div style="font-size:48px;margin-bottom:8px;">🚨</div>
      <h1 style="color:#EF4444;font-size:24px;font-weight:800;margin:0;letter-spacing:0.06em;text-transform:uppercase;">CRITICAL HEALTH ALERT</h1>
      <p style="color:rgba(255,255,255,0.5);font-size:13px;margin:6px 0 0;">PRANVAAYU BreatheAI — Personalized for your conditions</p>
    </div>

    <!-- Emergency Banner -->
    <div style="background:rgba(239,68,68,0.12);border-left:5px solid #EF4444;margin:24px 32px;padding:18px 20px;border-radius:0 14px 14px 0;">
      <div style="color:#EF4444;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:6px;">⚠ YOU ARE IN A HIGH-RISK GROUP</div>
      <div style="color:#fff;font-size:20px;font-weight:700;">AQI ${aqi} — ${aqiLabel}</div>
      <div style="color:rgba(255,255,255,0.5);font-size:13px;margin-top:4px;">at ${city} · Your conditions: <strong style="color:#EF4444;">${conditionsList}</strong></div>
    </div>

    <!-- Personal Greeting -->
    <div style="padding:0 32px 16px;">
      <p style="color:rgba(255,255,255,0.85);font-size:15px;line-height:1.7;margin:0;">
        Dear <strong style="color:#fff;">${displayName}</strong>,<br><br>
        This is a <strong style="color:#EF4444;">critical, personalized alert</strong> because you have reported <strong style="color:#EF4444;">${conditionsList}</strong>.<br><br>
        The AQI at your location is <strong style="color:${aqiColor};font-size:20px;">${aqi}</strong>, which is <strong style="color:#EF4444;">extremely dangerous for individuals with your medical history</strong>. 
        Even brief outdoor exposure can trigger acute episodes. <strong style="color:#fff;">Do NOT step outside unless absolutely unavoidable.</strong>
      </p>
    </div>

    <!-- Health Vitals -->
    <div style="margin:0 32px 20px;background:rgba(96,165,250,0.06);border:1px solid rgba(96,165,250,0.15);border-radius:14px;padding:20px;">
      <h3 style="color:#60A5FA;font-size:12px;font-weight:700;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.1em;">📊 Your Vitals & Environment</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        ${[
                    { label: "AQI", value: aqi, icon: "🌫️" },
                    { label: "PM2.5", value: pm25 != null ? pm25.toFixed(1) + " µg/m³" : "—", icon: "💨" },
                    { label: "Temp", value: temp != null ? temp + "°C" : "—", icon: "🌡️" },
                    hp.spo2 ? { label: "SpO₂", value: hp.spo2 + "%", icon: "🫁" } : null,
                    hp.bpm ? { label: "BPM", value: hp.bpm, icon: "💓" } : null,
                    hp.age ? { label: "Age", value: hp.age, icon: "👤" } : null,
                ].filter(Boolean).map(s => `
          <div style="text-align:center;flex:1;min-width:70px;background:rgba(255,255,255,0.03);border-radius:10px;padding:10px 6px;">
            <div style="font-size:18px;">${s.icon}</div>
            <div style="color:rgba(255,255,255,0.4);font-size:9px;text-transform:uppercase;letter-spacing:0.08em;margin-top:3px;">${s.label}</div>
            <div style="color:#fff;font-weight:700;font-size:14px;margin-top:2px;">${s.value}</div>
          </div>
        `).join("")}
      </div>
      ${spo2Warning}
      ${bpmWarning}
    </div>

    <!-- Condition-Specific Warnings -->
    <div style="margin:0 32px 20px;">
      <h3 style="color:#EF4444;font-size:13px;font-weight:700;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.08em;">🫁 Condition-Specific Warnings</h3>
      ${conditionWarnings.map(w => `
        <div style="background:rgba(239,68,68,0.06);border:1px solid rgba(239,68,68,0.12);border-radius:12px;padding:14px 16px;margin-bottom:10px;">
          <div style="color:#EF4444;font-weight:700;font-size:14px;margin-bottom:6px;">${w.icon} ${w.title}</div>
          <div style="color:rgba(255,255,255,0.75);font-size:12px;line-height:1.6;">${w.text}</div>
        </div>
      `).join("")}
    </div>

    <!-- Emergency Action Plan -->
    <div style="margin:0 32px 20px;">
      <h3 style="color:#FBBF24;font-size:13px;font-weight:700;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.08em;">🛡️ Your Emergency Action Plan</h3>
      ${[
                    "🚫 STAY INDOORS — zero outdoor exposure until AQI drops below 80",
                    "😷 N95/FFP2 mask is MANDATORY even for stepping to the balcony",
                    "💊 Pre-medicate now — take your prescribed controller medication",
                    "🫁 Keep rescue inhaler / nebulizer within arm's reach at all times",
                    "🌬️ Run air purifier on MAX — seal all windows and doors",
                    "📱 Keep your doctor's number saved — call if SpO₂ drops below 92%",
                    "💧 Drink warm water frequently — helps thin mucus in airways",
                    "🧘 Practice pursed-lip breathing to improve oxygen exchange",
                    "🚗 If you MUST go out — car with recirculated AC + N95 mask",
                    "🏥 Go to ER immediately if: chest tightness, wheezing, blue lips, or severe breathlessness",
                ].map(p => `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
          <div style="color:rgba(255,255,255,0.85);font-size:13px;line-height:1.5;">${p}</div>
        </div>
      `).join("")}
    </div>

    <!-- Emergency CTA -->
    <div style="margin:0 32px 24px;background:rgba(239,68,68,0.1);border:2px solid rgba(239,68,68,0.3);border-radius:14px;padding:20px;text-align:center;">
      <div style="font-size:28px;margin-bottom:8px;">🏥</div>
      <div style="color:#EF4444;font-weight:800;font-size:16px;margin-bottom:4px;">When to call Emergency Services</div>
      <div style="color:rgba(255,255,255,0.65);font-size:12px;line-height:1.6;">
        Severe breathlessness at rest · SpO₂ below 88% · Blue or grey lips/nails<br>
        Chest pain · Cannot speak in full sentences · Rescue inhaler not helping after 3 puffs
      </div>
    </div>

    <!-- Footer -->
    <div style="padding:20px 32px;border-top:1px solid rgba(239,68,68,0.15);text-align:center;">
      <p style="color:rgba(255,255,255,0.3);font-size:11px;margin:0;line-height:1.6;">
        This CRITICAL alert was personalized for your medical conditions: ${conditionsList}.<br>
        Sent by PRANVAAYU BreatheAI because AQI exceeded 80 at your location.<br>
        You'll receive a new alert each time you log in. Stay safe. 🌿
      </p>
    </div>
  </div>
</body>
</html>`;

        } else {
            /* ══════════════════════════════════════════════════════════
               NORMAL EMAIL — for users without respiratory conditions
               ══════════════════════════════════════════════════════════ */

            const precautions = aqi >= 200 ? [
                "🚫 Stay indoors completely — air is hazardous",
                "😷 Wear an N95/FFP2 mask if you must go out",
                "🪟 Keep all windows and doors sealed",
                "🌬️ Run an air purifier on the highest setting",
                "💊 Carry any medication you may need",
                "🚗 Avoid starting the car or motorcycle",
                "🏃 Cancel all outdoor exercise, even light walking",
                "👶 Keep children and elderly away from windows",
                "💧 Drink plenty of water to flush toxins",
                "🩺 Seek medical help if you feel chest tightness or difficulty breathing",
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

            subject = `⚠️ Air Quality Alert — AQI ${aqi} (${aqiLabel}) in ${city}`;

            html = `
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
        Hi ${displayName}, 👋<br><br>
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
        You'll receive a new alert each time you log in.<br>
        Stay safe — breathe clean. 🌿
      </p>
    </div>
  </div>
</body>
</html>`;
        }

        await transporter.sendMail({
            from: `"PRANVAAYU BreatheAI 🫁" <${process.env.GMAIL_USER}>`,
            to: toEmail,
            subject,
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

${context?.healthProfile ? `## User's Health Profile:
- **Name:** ${context.healthProfile.name || "Not provided"}
- **Age:** ${context.healthProfile.age || "Not provided"}
- **Gender:** ${context.healthProfile.gender || "Not provided"}
- **SpO₂:** ${context.healthProfile.spo2 ? context.healthProfile.spo2 + "%" : "Not provided"}
- **Heart Rate (BPM):** ${context.healthProfile.bpm || "Not provided"}
- **Respiratory Conditions:** ${context.healthProfile.respiratoryConditions?.length ? context.healthProfile.respiratoryConditions.join(", ") : "None reported"}

IMPORTANT: Use this health profile to give HIGHLY PERSONALIZED advice. If the user has asthma, COPD, or other respiratory conditions, be extra cautious in your recommendations. Factor in their age and vitals when advising on outdoor activity.
` : ""}

Answer concisely and helpfully. Use the data above to give personalized, accurate advice.
If asked whether it's safe to go outside, exercise, or travel — factor in AQI, PM2.5, weather, AND the user's health profile.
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
