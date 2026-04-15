const express = require("express");
const { redisClient, scriptShas } = require("../redisClient");

const router = express.Router();

router.post("/submit", async (req, res, next) => {
  try {
    const { gameId, roundId, playerId, answer } = req.body;
    if (!gameId || !roundId || !playerId || !answer) {
      return res.status(400).json({ error: "gameId, roundId, playerId, and answer are required" });
    }

    const currentTime = Date.now();

    const result = await redisClient.evalSha(scriptShas.submitAnswer, {
      keys: [
        `game_round:${gameId}:${roundId}`,
        `submissions:${gameId}:${roundId}`,
        `leaderboard:game:${gameId}`
      ],
      arguments: [
        currentTime.toString(),
        playerId,
        answer
      ]
    });

    if (result === "ROUND_EXPIRED") {
      return res.status(403).json({ status: "ERROR", code: "ROUND_EXPIRED" });
    }

    if (result === "DUPLICATE_SUBMISSION") {
      return res.status(400).json({ status: "ERROR", code: "DUPLICATE_SUBMISSION" });
    }

    return res.status(200).json({ status: "SUCCESS", newScore: parseInt(result, 10) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;