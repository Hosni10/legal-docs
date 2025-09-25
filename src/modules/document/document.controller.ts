import type { Request, Response } from "express"
import { DocumentService } from "./document.service"
import { ResponseUtil } from "../../utils/response"
import logger from "../../utils/logger"

export class DocumentController {
  private documentService: DocumentService

  constructor() {
    this.documentService = new DocumentService()
  }

  /**
   * Get all documents with pagination and filtering
   */
  public getDocuments = async (req: Request, res: Response): Promise<Response> => {
    try {
      const {
        page = 1,
        limit = 20,
        type,
        status,
        language = "ar",
        sortBy = "createdAt",
        sortOrder = "desc",
      } = req.query

      const filters = {
        type: type as string,
        status: status as string,
        language: language as string,
      }

      const pagination = {
        page: Number.parseInt(page as string),
        limit: Math.min(Number.parseInt(limit as string), 100), // Max 100 per page
      }

      const sort = {
        [sortBy as string]: sortOrder === "desc" ? -1 : 1,
      }

      const result = await this.documentService.getDocuments(filters, pagination, sort)

      return ResponseUtil.successWithPagination(
        res,
        result.documents,
        result.pagination,
        "Documents retrieved successfully",
      )
    } catch (error) {
      logger.error("Error in getDocuments:", error)
      return ResponseUtil.error(res, "Failed to retrieve documents")
    }
  }

  /**
   * Get document by ID with type-specific details
   */
  public getDocumentById = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { id } = req.params
      const { includeSpecific = "true" } = req.query

      const document = await this.documentService.getDocumentById(id, includeSpecific === "true")

      if (!document) {
        return ResponseUtil.notFound(res, "Document not found")
      }

      return ResponseUtil.success(res, document, "Document retrieved successfully")
    } catch (error) {
      logger.error("Error in getDocumentById:", error)
      return ResponseUtil.error(res, "Failed to retrieve document")
    }
  }

  /**
   * Get document statistics
   */
  public getDocumentStats = async (req: Request, res: Response): Promise<Response> => {
    try {
      const stats = await this.documentService.getDocumentStats()
      return ResponseUtil.success(res, stats, "Document statistics retrieved successfully")
    } catch (error) {
      logger.error("Error in getDocumentStats:", error)
      return ResponseUtil.error(res, "Failed to retrieve document statistics")
    }
  }

  /**
   * Get documents by type with type-specific details
   */
  public getDocumentsByType = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { type } = req.params
      const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = req.query

      const pagination = {
        page: Number.parseInt(page as string),
        limit: Math.min(Number.parseInt(limit as string), 100),
      }

      const sort = {
        [sortBy as string]: sortOrder === "desc" ? -1 : 1,
      }

      const result = await this.documentService.getDocumentsByType(type as any, pagination, sort)

      return ResponseUtil.successWithPagination(
        res,
        result.documents,
        result.pagination,
        `${type} documents retrieved successfully`,
      )
    } catch (error) {
      logger.error("Error in getDocumentsByType:", error)
      return ResponseUtil.error(res, "Failed to retrieve documents by type")
    }
  }
}
