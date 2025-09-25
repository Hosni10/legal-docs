import type { Response } from "express"

export interface ApiResponse<T = any> {
  success: boolean
  message: string
  data?: T
  error?: string
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export class ResponseUtil {
  static success<T>(res: Response, data: T, message = "Success", statusCode = 200): Response {
    const response: ApiResponse<T> = {
      success: true,
      message,
      data,
    }
    return res.status(statusCode).json(response)
  }

  static successWithPagination<T>(
    res: Response,
    data: T,
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    },
    message = "Success",
    statusCode = 200,
  ): Response {
    const response: ApiResponse<T> = {
      success: true,
      message,
      data,
      pagination,
    }
    return res.status(statusCode).json(response)
  }

  static error(res: Response, message: string, statusCode = 500, error?: string): Response {
    const response: ApiResponse = {
      success: false,
      message,
      error,
    }
    return res.status(statusCode).json(response)
  }

  static validationError(res: Response, message = "Validation failed", errors?: any): Response {
    const response: ApiResponse = {
      success: false,
      message,
      error: errors,
    }
    return res.status(400).json(response)
  }

  static notFound(res: Response, message = "Resource not found"): Response {
    return this.error(res, message, 404)
  }

  static unauthorized(res: Response, message = "Unauthorized"): Response {
    return this.error(res, message, 401)
  }

  static forbidden(res: Response, message = "Forbidden"): Response {
    return this.error(res, message, 403)
  }
}
