import { Router } from "express"
import documentRoutes from "../modules/document/document.route"
import searchRoutes from "../modules/search/search.route"

class RouteConfig {
  private router: Router

  constructor() {
    this.router = Router()
    this.setupRoutes()
  }

  private setupRoutes(): void {
    // Health check route
    this.router.get("/health", (req, res) => {
      res.status(200).json({
        status: "OK",
        timestamp: new Date().toISOString(),
        service: "Legal Documents API",
        version: "1.0.0",
      })
    })

    // API routes
    this.router.use("/documents", documentRoutes)
    this.router.use("/search", searchRoutes)

    // 404 handler for API routes
    this.router.use("*", (req, res) => {
      res.status(404).json({
        error: "Route not found",
        path: req.originalUrl,
        method: req.method,
      })
    })
  }

  public getRouter(): Router {
    return this.router
  }
}

export default RouteConfig
