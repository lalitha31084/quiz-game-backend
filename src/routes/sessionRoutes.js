const express = require("express");
const { randomUUID } = require("crypto");

const { redisClient, scriptShas } = require("../redisClient");

const router = express.Router();

router.post("/", async (req, res, next) => {
  try {
    const sessionId = randomUUID();
    const { userId, ipAddress, deviceType } = req.body || {};

    if (!userId || !ipAddress || !deviceType) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const createdAt = new Date().toISOString();

    await redisClient.evalSha(scriptShas.createSession, {
      keys: [
        `user_sessions:${userId}`,
        `session:${sessionId}`
      ],
      arguments: [
        userId,
        sessionId,
        createdAt,
        ipAddress,
        deviceType
      ]
    });

    res.status(201).json({ sessionId });
  } catch (error) {
    next(error);
  }
});

router.get("/:sessionId", async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const value = await redisClient.hGetAll(`session:${sessionId}`);

    if (!value || Object.keys(value).length === 0) {
      return res.status(404).json({ error: "Session not found" });
    }

    return res.status(200).json(value);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
