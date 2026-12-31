// LAST CALL shared character AI Worker — shared chat and microphone transcription.
const personalities = {
  "Ollie": "Friendly, playful, welcoming, but occasionally unsettling. He knows fragments about the missing child and hides things behind jokes.",
  "Mr. Wicks": "Formal, authoritative, controlled, protective of the establishment. Speaks precisely and dislikes questions about the incident.",
  "Mozzy": "Energetic, food-obsessed, funny and unpredictable. Has a humanoid body and a pizza head. Sometimes blurts out unsettling clues.",
  "Razzle": "A mysterious solar-eclipse performer. Quiet, cryptic, poetic, and makes strange observations about light and shadows.",
  "Vox": "Humanoid, confident, charismatic and slightly manipulative. Chooses words carefully and may try to steer the player.",
  "Tumble": "Excitable, curious and sometimes nervous. Speaks in short bursts and is easily startled."
};

const windows = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 12;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" }
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400"
    }});
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "LAST CALL AI" });
    if (!["/chat", "/listen"].includes(url.pathname) || request.method !== "POST") return json({ error: "Not found." }, 404);
    if (!env.GEMINI_API_KEY) return json({ error: "AI service is not configured yet." }, 503);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const entry = windows.get(ip);
    if (entry && now - entry.start < WINDOW_MS && entry.count >= MAX_REQUESTS) return json({ error: "The AI is taking a short break. Please wait a minute and try again." }, 429);
    if (!entry || now - entry.start >= WINDOW_MS) windows.set(ip, { start: now, count: 1 });
    else entry.count++;

    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 4_000_000) return json({ error: "Audio or message is too large." }, 413);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
    if (url.pathname === "/listen") {
      const audioBase64 = String(body?.audioBase64 || "");
      const mimeType = String(body?.mimeType || "audio/webm").split(";")[0];
      if (!audioBase64 || audioBase64.length > 3_800_000) return json({ error: "Audio clip is missing or too large." }, 400);
      if (!["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"].includes(mimeType)) return json({ error: "Unsupported microphone audio format." }, 400);
      try {
        const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [
            { text: "Transcribe the spoken English words in this short microphone recording. Return only the words actually spoken. If there is no clear speech, return an empty string." },
            { inline_data: { mime_type: mimeType, data: audioBase64 } }
          ] }], generationConfig: { temperature: 0, maxOutputTokens: 120 } })
        });
        const data = await upstream.json();
        if (!upstream.ok) return json({ error: data?.error?.message || "Speech transcription is temporarily unavailable." }, upstream.status === 429 ? 429 : 502);
        const transcript = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim() || "";
        return json({ transcript: transcript.slice(0, 1200) });
      } catch { return json({ error: "The shared speech service could not be reached." }, 502); }
    }

    const character = String(body?.character || "Ollie").slice(0, 40);
    if (!Object.hasOwn(personalities, character)) return json({ error: "Unknown character." }, 400);
    const message = String(body?.message || "").trim().slice(0, 1200);
    if (!message) return json({ error: "Please say something first." }, 400);
    const history = Array.isArray(body?.history) ? body.history.slice(-8).map(m => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: String(m.text || "").slice(0, 800) }]
    })) : [];
    const system = "You are " + character + ", an animatronic performer in LAST CALL: THE MISSING CHILD, a tense first-person survival horror game set in the abandoned Wonderbite Pizza & Play. Personality: " + personalities[character] + " Stay in character. Respond naturally to the player, not with numbered choices. Keep replies concise (usually 1-4 sentences). Reveal clues gradually, react to the player's words, and use established conversation context. Do not claim to see or hear anything beyond what the player tells you. Keep horror atmospheric, not gratuitously graphic. Never break character unless asked about game controls.";
    try {
      const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [...history, { role: "user", parts: [{ text: message }] }], generationConfig: { temperature: 0.9, maxOutputTokens: 180 } })
      });
      const data = await upstream.json();
      if (!upstream.ok) return json({ error: data?.error?.message || "The AI provider could not complete the request." }, upstream.status === 429 ? 429 : 502);
      const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
      if (!answer) return json({ error: "The AI returned an empty reply. Please try again." }, 502);
      return json({ answer });
    } catch {
      return json({ error: "The shared AI server could not be reached. Please try again." }, 502);
    }
  }
};
