const applyCors = require("./_cors");

module.exports = async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { docId, minutesPerDay = 20, examDate, today = new Date().toISOString().slice(0,10) } = await readJson(req);
    if (!docId) return res.status(400).json({ error: "docId is required" });

    const days = buildDays(today, examDate, 14); // 14-day default if no exam date

    // Simple cadence v1: Day1 New, Day2 Weakness, Day3 Mixed + repeat. Last 3 days: taper + cram.
    const studyDays = days.map((date, i, arr) => {
      const last3 = i >= arr.length - 3;
      if (last3) {
        return {
          date, blocks: [
            { type: "flashcards", minutes: Math.max(5, Math.round(minutesPerDay * 0.4)) },
            { type: "quiz", minutes: Math.max(5, Math.round(minutesPerDay * 0.4)) },
            { type: "cram", minutes: Math.max(2, Math.round(minutesPerDay * 0.2)) }
          ]
        };
      }
      if (i % 3 === 0) {
        return { date, blocks: [
          { type: "flashcards", minutes: Math.round(minutesPerDay * 0.5) },
          { type: "quiz", minutes: Math.round(minutesPerDay * 0.5) }
        ]};
      } else if (i % 3 === 1) {
        return { date, blocks: [
          { type: "weakness", minutes: Math.round(minutesPerDay * 0.6) },
          { type: "cram", minutes: Math.round(minutesPerDay * 0.4) }
        ]};
      } else {
        return { date, blocks: [
          { type: "mixed_quiz", minutes: Math.round(minutesPerDay * 0.7) },
          { type: "flashcards", minutes: Math.round(minutesPerDay * 0.3) }
        ]};
      }
    });

    // v1 readiness: grows linearly with scheduled time
    const totalMinutes = studyDays.reduce((s, d) => s + d.blocks.reduce((x,b)=>x+b.minutes,0), 0);
    const readiness = Math.min(0.9, totalMinutes / (minutesPerDay * studyDays.length)) * 0.8 + 0.2; // 20–90%

    return res.status(200).json({
      docId,
      plan: { studyDays, readiness }
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Plan failed", details: String(e) });
  }
};

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function buildDays(startISO, examISO, defaultSpan) {
  const start = new Date(startISO);
  let days = [];
  if (examISO) {
    const end = new Date(examISO);
    const ms = end - start;
    const n = Math.max(1, Math.ceil(ms / (1000*60*60*24)));
    for (let i=0;i<n;i++) days.push(dateAdd(start, i));
  } else {
    for (let i=0;i<defaultSpan;i++) days.push(dateAdd(start, i));
  }
  return days;
}
function dateAdd(d, addDays) {
  const x = new Date(d);
  x.setDate(x.getDate() + addDays);
  return x.toISOString().slice(0,10);
}
