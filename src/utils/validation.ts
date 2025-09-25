import Joi from "joi"
import { Types } from "mongoose"

/**
 * Common validation schemas and utilities
 */
export class ValidationUtils {
  /**
   * MongoDB ObjectId validation schema
   */
  static objectIdSchema = Joi.string()
    .custom((value, helpers) => {
      if (!Types.ObjectId.isValid(value)) {
        return helpers.error("any.invalid")
      }
      return value
    }, "ObjectId validation")
    .messages({
      "any.invalid": "Invalid ObjectId format",
    })

  /**
   * Date range validation
   */
  static dateRangeSchema = Joi.object({
    from: Joi.date().iso().optional(),
    to: Joi.date().iso().min(Joi.ref("from")).optional(),
  }).messages({
    "date.min": "End date must be after start date",
  })

  /**
   * Pagination validation schema
   */
  static paginationSchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
  })

  /**
   * Sort validation schema
   */
  static sortSchema = Joi.object({
    sortBy: Joi.string().default("createdAt"),
    sortOrder: Joi.string().valid("asc", "desc").default("desc"),
  })

  /**
   * Arabic text validation
   */
  static arabicTextSchema = Joi.string()
    .pattern(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/)
    .messages({
      "string.pattern.base": "Text must contain Arabic characters",
    })

  /**
   * File validation
   */
  static fileValidationSchema = Joi.object({
    filename: Joi.string()
      .pattern(/\.(docx|pdf)$/i)
      .required()
      .messages({
        "string.pattern.base": "File must be a DOCX or PDF document",
      }),
    size: Joi.number()
      .max(50 * 1024 * 1024)
      .required()
      .messages({
        "number.max": "File size cannot exceed 50MB",
      }),
  })

  /**
   * Validate array of strings
   */
  static stringArraySchema = (minItems = 0, maxItems = 100) =>
    Joi.array().items(Joi.string().trim()).min(minItems).max(maxItems)

  /**
   * Validate search query
   */
  static searchQuerySchema = Joi.string().min(1).max(500).trim().required().messages({
    "string.empty": "Search query cannot be empty",
    "string.min": "Search query must be at least 1 character",
    "string.max": "Search query cannot exceed 500 characters",
    "any.required": "Search query is required",
  })

  /**
   * Validate language code
   */
  static languageSchema = Joi.string().valid("ar", "en", "fr").default("ar").messages({
    "any.only": "Language must be one of: ar, en, fr",
  })

  /**
   * Custom validation for Arabic legal document numbers
   */
  static legalDocumentNumberSchema = Joi.string().pattern(/^\d+$/).min(1).max(10).messages({
    "string.pattern.base": "Document number must contain only digits",
    "string.min": "Document number must be at least 1 digit",
    "string.max": "Document number cannot exceed 10 digits",
  })

  /**
   * Year validation (reasonable range for legal documents)
   */
  static yearSchema = Joi.number()
    .integer()
    .min(1900)
    .max(new Date().getFullYear() + 1)
    .messages({
      "number.min": "Year must be 1900 or later",
      "number.max": `Year cannot be later than ${new Date().getFullYear() + 1}`,
    })

  /**
   * Validate confidence score
   */
  static confidenceSchema = Joi.number().min(0).max(1).precision(2).messages({
    "number.min": "Confidence must be between 0 and 1",
    "number.max": "Confidence must be between 0 and 1",
  })
}
