const express = require("express");
const { redisSubscriber } = require("../redisClient");

const router = express.Router();

router.get("/", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  res.write("event: connected\n");
  res.write(`data: ${JSON.stringify({ connected: true, ts: Date.now() })}\n\n`);

  const timer = setInterval(() => {
    res.write("event: heartbeat\n");
    res.write(`data: ${JSON.stringify({ ts: Date.now() })}\n\n`);
  }, 15000);

  const listener = (message, channel) => {
    try {
      const parsed = JSON.parse(message);
      res.write(`event: ${parsed.event}\n`);
      res.write(`data: ${JSON.stringify(parsed.data)}\n\n`);
    } catch (err) {
      // Ignore parsing errs
    }
  };

  await redisSubscriber.subscribe("game-events", listener);

  req.on("close", async () => {
    clearInterval(timer);
    await redisSubscriber.unsubscribe("game-events", listener);
  });
});

module.exports = router;
