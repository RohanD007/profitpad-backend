const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => res.json({ ok: true }));

app.post("/v1/account/recovery-email/send-verification", (req, res) => {
  console.log("✅ send-verification hit", {
    time: new Date().toISOString(),
    ip: req.ip,
    body: req.body,
    headers: {
      "content-type": req.headers["content-type"],
      "user-agent": req.headers["user-agent"]
    }
  });

  // This is still a stub unless you add real email sending below.
  res.json({ ok: true, message: "local dev: request accepted" });
});

app.listen(3000, "0.0.0.0", () => {
  console.log("Local API running on http://0.0.0.0:3000");
});