const fs = require("fs");
const path = require("path");
const { createClient } = require("redis");

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const redisClient = createClient({
  url: redisUrl,
  socket: {
    // Stop retrying forever so local dev fails fast with a clear message.
    reconnectStrategy: (retries) => {
      if (retries >= 3) {
        return new Error("Redis reconnect limit reached");
      }

      return Math.min(retries * 200, 1000);
    }
  }
});

const scriptShas = {
  createSession: null,
  submitAnswer: null
};

let hasLoggedConnectionRefused = false;

redisClient.on("error", (error) => {
  if (error && error.code === "ECONNREFUSED") {
    if (!hasLoggedConnectionRefused) {
      hasLoggedConnectionRefused = true;
      console.error("Redis connection refused. Retrying...");
    }

    return;
  }

  console.error("Redis error:", error);
});

function loadScript(scriptName) {
  const scriptPath = path.join(__dirname, "scripts", scriptName);
  return fs.readFileSync(scriptPath, "utf8");
}

async function loadLuaScripts() {
  const createSessionScript = loadScript("createSession.lua");
  const submitAnswerScript = loadScript("submitAnswer.lua");

  scriptShas.createSession = await redisClient.sendCommand([
    "SCRIPT",
    "LOAD",
    createSessionScript
  ]);

  scriptShas.submitAnswer = await redisClient.sendCommand([
    "SCRIPT",
    "LOAD",
    submitAnswerScript
  ]);
}

let redisSubscriber;

async function connectRedis() {
  if (!redisClient.isOpen) {
    try {
      await redisClient.connect();
      redisSubscriber = redisClient.duplicate();
      await redisSubscriber.connect();
      await loadLuaScripts();
      console.log("Connected to Redis and loaded Lua scripts");
    } catch (error) {
      throw new Error(
        `Unable to connect to Redis at ${redisUrl}. Start Redis first (for example: docker compose up -d redis).`,
        { cause: error }
      );
    }
  }
}

module.exports = {
  redisClient,
  get redisSubscriber() { return redisSubscriber; },
  connectRedis,
  loadLuaScripts,
  scriptShas
};
