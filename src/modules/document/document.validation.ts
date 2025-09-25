import type { Request, Response, NextFunction } from "express"
import Joi from "joi"
import { DocumentType } from "../../models"
import { ResponseUtil } from "../../utils/response"
import { Types } from "mongoose"

export class DocumentValidation {
  /**
   * Validate get documents query parameters
   */
  public validateGetDocuments = (req: Request, res: Response, next: NextFunction): void => {
    const schema = Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      type: Joi.string()
        .valid(...Object.values(DocumentType))
        .optional(),
      status: Joi.string().valid("draft", "published", "archived").optional(),
      language: Joi.string().min(2).max(5).default("ar"),
      sortBy: Joi.string().valid("createdAt", "updatedAt", "publishedDate", "title").default("createdAt"),
      sortOrder: Joi.string().valid("asc", "desc").default("desc"),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid query parameters", error.details)
      return
    }

    req.query = value
    next()
  }

  /**
   * Validate document ID parameter
   */
  public validateDocumentId = (req: Request, res: Response, next: NextFunction): void => {
    const { id } = req.params

    if (!Types.ObjectId.isValid(id)) {
      ResponseUtil.validationError(res, "Invalid document ID format")
      return
    }

    next()
  }

  /**
   * Validate document type parameter
   */
  public validateDocumentType = (req: Request, res: Response, next: NextFunction): void => {
    const { type } = req.params

    if (!Object.values(DocumentType).includes(type as DocumentType)) {
      ResponseUtil.validationError(
        res,
        `Invalid document type. Must be one of: ${Object.values(DocumentType).join(", ")}`,
      )
      return
    }

    next()
  }

  /**
   * Validate pagination parameters
   */
  public validatePagination = (req: Request, res: Response, next: NextFunction): void => {
    const schema = Joi.object({
      page: Joi.number().integer().min(1).default(1),
      limit: Joi.number().integer().min(1).max(100).default(20),
      sortBy: Joi.string().valid("createdAt", "updatedAt", "publishedDate", "title").default("createdAt"),
      sortOrder: Joi.string().valid("asc", "desc").default("desc"),
    })

    const { error, value } = schema.validate(req.query)

    if (error) {
      ResponseUtil.validationError(res, "Invalid pagination parameters", error.details)
      return
    }

    // Merge validated values back to req.query
    Object.assign(req.query, value)
    next()
  }
}
