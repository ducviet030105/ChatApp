import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import { initializeSocket } from "./socket/socket.js";
import { seedRbac } from "./rbac/rbacService.js";
dotenv.config();

const app = express();

app.use(express.json());
app.use(cors());

app.use("/auth", authRoutes);

const PORT = process.env.PORT || 3001;
const server = http.createServer(app);
initializeSocket(server);

connectDB()
  .then(async () => {
    console.log("Database Connected");
    await seedRbac();
    console.log("RBAC seeded");
    server.listen(PORT, () => {
      console.log("Server is running on port", PORT);
    });
  })
  .catch((error) => {
    console.log(
      "Failed to start server due to database connection error:",
      error,
    );
  });
