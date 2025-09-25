import express, { type Application, type Request, type Response, type NextFunction } from "express"
import cors from "cors"
import helmet from "helmet"
import compression from "compression"
import { envConfig } from "./config/env.config"
import DatabaseConfig from "./config/db.config"
import RouteConfig from "./config/route.config"
import logger from "./utils/logger"
import { ResponseUtil } from "./utils/response"

class Server {
  private app: Application
  private dbConfig: DatabaseConfig
  private routeConfig: RouteConfig

  constructor() {
    this.app = express()
    this.dbConfig = DatabaseConfig.getInstance()
    this.routeConfig = new RouteConfig()

    this.setupMiddleware()
    this.setupRoutes()
    this.setupErrorHandling()
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet())

    // CORS
    this.app.use(
      cors({
        origin: envConfig.NODE_ENV === "production" ? false : true,
        credentials: true,
      }),
    )

    // Compression
    this.app.use(compression())

    // Body parsing
    this.app.use(express.json({ limit: envConfig.MAX_FILE_SIZE }))
    this.app.use(express.urlencoded({ extended: true, limit: envConfig.MAX_FILE_SIZE }))

    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      logger.info(`${req.method} ${req.path} - ${req.ip}`)
      next()
    })
  }

  private setupRoutes(): void {
    // API routes
    this.app.use(envConfig.API_PREFIX, this.routeConfig.getRouter())

    // Root route
    this.app.get("/", (req: Request, res: Response) => {
      ResponseUtil.success(
        res,
        {
          service: "Legal Documents API",
          version: "1.0.0",
          environment: envConfig.NODE_ENV,
          timestamp: new Date().toISOString(),
        },
        "Legal Documents API is running",
      )
    })
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use("*", (req: Request, res: Response) => {
      ResponseUtil.notFound(res, `Route ${req.originalUrl} not found`)
    })

    // Global error handler
    this.app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
      logger.error("Unhandled error:", error)

      if (res.headersSent) {
        return next(error)
      }

      ResponseUtil.error(
        res,
        "Internal server error",
        500,
        envConfig.NODE_ENV === "development" ? error.message : undefined,
      )
    })

    // Unhandled promise rejection
    process.on("unhandledRejection", (reason: any, promise: Promise<any>) => {
      logger.error("Unhandled Rejection at:", promise, "reason:", reason)
    })

    // Uncaught exception
    process.on("uncaughtException", (error: Error) => {
      logger.error("Uncaught Exception:", error)
      process.exit(1)
    })
  }

  public async start(): Promise<void> {
    try {
      // Connect to database
      await this.dbConfig.connect()

      // Start server
      this.app.listen(envConfig.PORT, () => {
        logger.info(`Server running on port ${envConfig.PORT} in ${envConfig.NODE_ENV} mode`)
        logger.info(`API available at http://localhost:${envConfig.PORT}${envConfig.API_PREFIX}`)
      })
    } catch (error) {
      logger.error("Failed to start server:", error)
      process.exit(1)
    }
  }
}

// Start the server
const server = new Server()
server.start().catch((error) => {
  logger.error("Server startup failed:", error)
  process.exit(1)
})

export default Server
