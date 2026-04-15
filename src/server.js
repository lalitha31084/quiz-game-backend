require("dotenv").config();

const app = require("./app");
const { connectRedis } = require("./redisClient");

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  await connectRedis();

  app.listen(PORT, () => {
    console.log(`Quiz game backend listening on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
