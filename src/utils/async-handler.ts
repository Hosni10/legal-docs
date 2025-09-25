import type { Request, Response, NextFunction } from "express"

/**
 * Async error handler wrapper
 * Catches async errors and passes them to the global error handler
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

/**
 * Higher-order function for handling async operations with error catching
 */
export const withErrorHandling = <T extends any[], R>(fn: (...args: T) => Promise<R>) => {
  return async (...args: T): Promise<R | null> => {
    try {
      return await fn(...args)
    } catch (error) {
      console.error("Error in async operation:", error)
      return null
    }
  }
}

/**
 * Retry mechanism for async operations
 */
export const withRetry = <T extends any[], R>(fn: (...args: T) => Promise<R>, maxRetries = 3, delay = 1000) => {
  return async (...args: T): Promise<R> => {
    let lastError: Error

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn(...args)
      } catch (error) {
        lastError = error as Error

        if (attempt === maxRetries) {
          throw lastError
        }

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, delay * attempt))
      }
    }

    throw lastError!
  }
}
