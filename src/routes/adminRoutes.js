const express = require("express");
const { redisClient } = require("../redisClient");

const router = express.Router();

router.get("/sessions/user/:userId", async (req, res, next) => {
  try {
    const { userId } = req.params;
    const sessionIds = await redisClient.sMembers(`user_sessions:${userId}`);
    
    if (!sessionIds || sessionIds.length === 0) {
      return res.status(200).json([]);
    }

    const sessions = [];
    for (const id of sessionIds) {
      const sessionData = await redisClient.hGetAll(`session:${id}`);
      if (sessionData && Object.keys(sessionData).length > 0) {
        sessions.push({
          sessionId: sessionData.id || id,
          ipAddress: sessionData.ipAddress,
          lastActive: sessionData.lastActive,
          deviceType: sessionData.deviceType
        });
      }
    }

    res.status(200).json(sessions);
  } catch (error) {
    next(error);
  }
});

router.delete("/sessions/:sessionId", async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const sessionData = await redisClient.hGetAll(`session:${sessionId}`);
    
    if (sessionData && sessionData.userId) {
      await redisClient.sRem(`user_sessions:${sessionData.userId}`, sessionId);
    }
    
    await redisClient.del(`session:${sessionId}`);
    
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
