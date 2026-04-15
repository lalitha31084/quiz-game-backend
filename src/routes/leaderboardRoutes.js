const express = require("express");
const { redisClient } = require("../redisClient");

const router = express.Router();

router.post("/scores", async (req, res, next) => {
  try {
    const { playerId, points } = req.body;
    if (!playerId || typeof points !== "number") {
      return res.status(400).json({ error: "playerId and numeric points are required" });
    }

    const newScore = await redisClient.zIncrBy("leaderboard:global", points, playerId);
    
    await redisClient.publish("game-events", JSON.stringify({
      event: "leaderboard_updated",
      data: { playerId, newScore: parseFloat(newScore) }
    }));

    res.status(200).json({ playerId, newScore: parseFloat(newScore) });
  } catch (error) {
    next(error);
  }
});

router.get("/top/:count", async (req, res, next) => {
  try {
    const count = parseInt(req.params.count, 10);
    if (isNaN(count) || count <= 0) {
      return res.status(400).json({ error: "Invalid count" });
    }
    const rows = await redisClient.zRangeWithScores("leaderboard:global", 0, count - 1, { REV: true });

    const response = rows.map((item, index) => ({
      rank: index + 1,
      playerId: item.value,
      score: item.score
    }));
    
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
});

router.get("/player/:playerId", async (req, res, next) => {
  try {
    const { playerId } = req.params;
    
    const multi = redisClient.multi();
    multi.zRevRank("leaderboard:global", playerId);
    multi.zScore("leaderboard:global", playerId);
    multi.zCard("leaderboard:global");
    
    const [rank, score, totalPlayers] = await multi.exec();
    
    if (rank === null) {
      return res.status(404).json({ error: "Player not found" });
    }
    
    let percentile = 0;
    if (totalPlayers > 1) {
      percentile = ((totalPlayers - (rank + 1)) / (totalPlayers - 1)) * 100;
    } else if (totalPlayers === 1) {
      percentile = 100.0;
    }
    
    const [aboveData, belowData] = await Promise.all([
      rank > 0 ? redisClient.zRangeWithScores("leaderboard:global", Math.max(0, rank - 2), rank - 1, { REV: true }) : Promise.resolve([]),
      redisClient.zRangeWithScores("leaderboard:global", rank + 1, rank + 2, { REV: true })
    ]);
    
    const above = aboveData.map((item, index) => ({
      rank: Math.max(0, rank - 2) + index + 1,
      playerId: item.value,
      score: item.score
    }));
    
    const below = belowData.map((item, index) => ({
      rank: rank + 2 + index,
      playerId: item.value,
      score: item.score
    }));

    res.status(200).json({
      playerId,
      score: parseFloat(score),
      rank: rank + 1,
      percentile: parseFloat(percentile.toFixed(2)),
      nearbyPlayers: { above, below }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
