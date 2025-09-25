import mongoose from "mongoose"
import { envConfig } from "./env.config"
import logger from "../utils/logger"

class DatabaseConfig {
  private static instance: DatabaseConfig
  private isConnected = false

  private constructor() {}

  public static getInstance(): DatabaseConfig {
    if (!DatabaseConfig.instance) {
      DatabaseConfig.instance = new DatabaseConfig()
    }
    return DatabaseConfig.instance
  }

  public async connect(): Promise<void> {
    if (this.isConnected) {
      logger.info("Database already connected")
      return
    }

    try {
      const options: mongoose.ConnectOptions = {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        bufferCommands: false,
        // bufferMaxEntries: 0,
      }

      await mongoose.connect(envConfig.MONGODB_URI, options)

      this.isConnected = true
      logger.info(`MongoDB connected successfully to ${envConfig.DB_NAME}`)

      // Handle connection events
      mongoose.connection.on("error", (error) => {
        logger.error("MongoDB connection error:", error)
        this.isConnected = false
      })

      mongoose.connection.on("disconnected", () => {
        logger.warn("MongoDB disconnected")
        this.isConnected = false
      })

      mongoose.connection.on("reconnected", () => {
        logger.info("MongoDB reconnected")
        this.isConnected = true
      })

      // Graceful shutdown
      process.on("SIGINT", async () => {
        await this.disconnect()
        process.exit(0)
      })
    } catch (error) {
      logger.error("MongoDB connection failed:", error)
      throw error
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isConnected) {
      return
    }

    try {
      await mongoose.connection.close()
      this.isConnected = false
      logger.info("MongoDB disconnected successfully")
    } catch (error) {
      logger.error("Error disconnecting from MongoDB:", error)
      throw error
    }
  }

  public getConnectionStatus(): boolean {
    return this.isConnected
  }

  public getConnection(): mongoose.Connection {
    return mongoose.connection
  }
}

export default DatabaseConfig
