import type { Request, Response, NextFunction } from "express"
import Joi from "joi"
import { DocumentType } from "../../models"
import { ResponseUtil } from "../../utils/response"
import { Types } from "mongoose"

export class SearchValidation {
  /**
   * Validate basic search parameters
   */
  public validateSearch = (req: Request, res: Response, next: NextFunction): void => {
    const schema = Joi.object({
      q: Joi.string().min(1).max(500).required().messages({
        "string.empty": "Search query cannot be empty",
        "string.min": "Search query must be at least 1 character",
        "string.max": "Search query cannot exceed 500 characters",
        "any.required": "Search query is required",
      }),
      type: Joi.string()
        .valid(...Object.values(DocumentType))
        .optional(),
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      minScore: Joi.number().min(0).max(1).default(0.1),
      sortBy: Joi.string().valid("relevance", "date", "title").default("relevance"),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid search parameters", error.details)
      return
    }

    req.query = value
    next()
  }

  /**
   * Validate advanced search parameters
   */
  public validateAdvancedSearch = (req: Request, res: Response, next: NextFunction): void => {
    const schema = Joi.object({
      q: Joi.string().min(1).max(500).optional(),
      type: Joi.string()
        .valid(...Object.values(DocumentType))
        .optional(),
      dateFrom: Joi.date().iso().optional(),
      dateTo: Joi.date().iso().min(Joi.ref("dateFrom")).optional(),
      tags: Joi.string().optional(), // Comma-separated tags
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      minScore: Joi.number().min(0).max(1).default(0.1),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid advanced search parameters", error.details)
      return
    }

    req.query = value
    next()
  }

  /**
   * Validate search suggestions parameters
   */
  public validateSuggestions = (req: Request, res: Response, next: NextFunction): void => {
    const schema = Joi.object({
      q: Joi.string().min(2).max(100).required().messages({
        "string.min": "Query must be at least 2 characters for suggestions",
        "string.max": "Query cannot exceed 100 characters",
        "any.required": "Query parameter is required",
      }),
      limit: Joi.number().integer().min(1).max(50).default(10),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid suggestion parameters", error.details)
      return
    }

    req.query = value
    next()
  }

  /**
   * Validate document ID for similar documents
   */
  public validateDocumentId = (req: Request, res: Response, next: NextFunction): void => {
    const { id } = req.params

    if (!Types.ObjectId.isValid(id)) {
      ResponseUtil.validationError(res, "Invalid document ID format")
      return
    }

    // Validate query parameters
    const schema = Joi.object({
      limit: Joi.number().integer().min(1).max(20).default(5),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid query parameters", error.details)
      return
    }

    req.query = value
    next()
  }
}
