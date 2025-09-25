import type { Request, Response, NextFunction } from "express"
import type { MongoError } from "mongodb"
import type { Error as MongooseError } from "mongoose"
import logger from "./logger"
import { ResponseUtil } from "./response"

export interface AppError extends Error {
  statusCode?: number
  isOperational?: boolean
}

export class ErrorHandler {
  /**
   * Handle MongoDB duplicate key error
   */
  private static handleDuplicateKeyError(error: MongoError): AppError {
    const field = Object.keys((error as any).keyValue)[0]
    const message = `Duplicate value for field: ${field}`
    const appError = new Error(message) as AppError
    appError.statusCode = 400
    appError.isOperational = true
    return appError
  }

  /**
   * Handle Mongoose validation error
   */
  private static handleValidationError(error: MongooseError.ValidationError): AppError {
    const errors = Object.values(error.errors).map((err) => err.message)
    const message = `Validation Error: ${errors.join(". ")}`
    const appError = new Error(message) as AppError
    appError.statusCode = 400
    appError.isOperational = true
    return appError
  }

  /**
   * Handle Mongoose cast error
   */
  private static handleCastError(error: MongooseError.CastError): AppError {
    const message = `Invalid ${error.path}: ${error.value}`
    const appError = new Error(message) as AppError
    appError.statusCode = 400
    appError.isOperational = true
    return appError
  }

  /**
   * Handle JWT errors
   */
  private static handleJWTError(): AppError {
    const appError = new Error("Invalid token. Please log in again.") as AppError
    appError.statusCode = 401
    appError.isOperational = true
    return appError
  }

  /**
   * Handle JWT expired error
   */
  private static handleJWTExpiredError(): AppError {
    const appError = new Error("Your token has expired. Please log in again.") as AppError
    appError.statusCode = 401
    appError.isOperational = true
    return appError
  }

  /**
   * Send error response in development
   */
  private static sendErrorDev(error: AppError, res: Response): void {
    ResponseUtil.error(res, error.message, error.statusCode || 500, {
      error: error,
      stack: error.stack,
    })
  }

  /**
   * Send error response in production
   */
  private static sendErrorProd(error: AppError, res: Response): void {
    // Operational, trusted error: send message to client
    if (error.isOperational) {
      ResponseUtil.error(res, error.message, error.statusCode || 500)
    } else {
      // Programming or other unknown error: don't leak error details
      logger.error("ERROR:", error)
      ResponseUtil.error(res, "Something went wrong!", 500)
    }
  }

  /**
   * Global error handling middleware
   */
  public static globalErrorHandler = (error: any, req: Request, res: Response, next: NextFunction): void => {
    error.statusCode = error.statusCode || 500
    error.status = error.status || "error"

    if (process.env.NODE_ENV === "development") {
      ErrorHandler.sendErrorDev(error, res)
    } else {
      let err = { ...error }
      err.message = error.message

      // Handle specific error types
      if (error.code === 11000) {
        err = ErrorHandler.handleDuplicateKeyError(err)
      }
      if (error.name === "ValidationError") {
        err = ErrorHandler.handleValidationError(err)
      }
      if (error.name === "CastError") {
        err = ErrorHandler.handleCastError(err)
      }
      if (error.name === "JsonWebTokenError") {
        err = ErrorHandler.handleJWTError()
      }
      if (error.name === "TokenExpiredError") {
        err = ErrorHandler.handleJWTExpiredError()
      }

      ErrorHandler.sendErrorProd(err, res)
    }
  }

  /**
   * Handle unhandled routes
   */
  public static handleUnhandledRoutes = (req: Request, res: Response, next: NextFunction): void => {
    const error = new Error(`Can't find ${req.originalUrl} on this server!`) as AppError
    error.statusCode = 404
    error.isOperational = true
    next(error)
  }

  /**
   * Create operational error
   */
  public static createError(message: string, statusCode: number): AppError {
    const error = new Error(message) as AppError
    error.statusCode = statusCode
    error.isOperational = true
    return error
  }
}
