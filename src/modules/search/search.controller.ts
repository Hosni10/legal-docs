import type { Request, Response } from "express"
import { SearchService } from "./search.service"
import { ResponseUtil } from "../../utils/response"
import logger from "../../utils/logger"

export class SearchController {
  private searchService: SearchService

  constructor() {
    this.searchService = new SearchService()
  }

  /**
   * Search documents with text query
   */
  public searchDocuments = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { q, type, page = 1, limit = 20, minScore = 0.1, sortBy = "relevance" } = req.query

      if (!q || typeof q !== "string" || q.trim().length === 0) {
        return ResponseUtil.validationError(res, "Search query is required")
      }

      const searchOptions = {
        query: q.trim(),
        type: type as string,
        page: Number.parseInt(page as string),
        limit: Math.min(Number.parseInt(limit as string), 100),
        minScore: Number.parseFloat(minScore as string),
        sortBy: sortBy as string,
      }

      const result = await this.searchService.searchDocuments(searchOptions)

      return ResponseUtil.successWithPagination(
        res,
        result.documents,
        result.pagination,
        `Found ${result.pagination.total} documents matching "${q}"`,
      )
    } catch (error) {
      logger.error("Error in searchDocuments:", error)
      return ResponseUtil.error(res, "Search failed")
    }
  }

  /**
   * Advanced search with multiple criteria
   */
  public advancedSearch = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { q, type, dateFrom, dateTo, tags, page = 1, limit = 20, minScore = 0.1 } = req.query

      const searchCriteria = {
        query: q as string,
        type: type as string,
        dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
        dateTo: dateTo ? new Date(dateTo as string) : undefined,
        tags: tags ? (tags as string).split(",").map((tag) => tag.trim()) : undefined,
        page: Number.parseInt(page as string),
        limit: Math.min(Number.parseInt(limit as string), 100),
        minScore: Number.parseFloat(minScore as string),
      }

      const result = await this.searchService.advancedSearch(searchCriteria)

      return ResponseUtil.successWithPagination(res, result.documents, result.pagination, `Advanced search completed`)
    } catch (error) {
      logger.error("Error in advancedSearch:", error)
      return ResponseUtil.error(res, "Advanced search failed")
    }
  }

  /**
   * Get search suggestions
   */
  public getSearchSuggestions = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { q, limit = 10 } = req.query

      if (!q || typeof q !== "string" || q.trim().length < 2) {
        return ResponseUtil.validationError(res, "Query must be at least 2 characters")
      }

      const suggestions = await this.searchService.getSearchSuggestions(q.trim(), Number.parseInt(limit as string))

      return ResponseUtil.success(res, suggestions, "Search suggestions retrieved")
    } catch (error) {
      logger.error("Error in getSearchSuggestions:", error)
      return ResponseUtil.error(res, "Failed to get search suggestions")
    }
  }

  /**
   * Get similar documents
   */
  public getSimilarDocuments = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { id } = req.params
      const { limit = 5 } = req.query

      const similarDocuments = await this.searchService.getSimilarDocuments(id, Number.parseInt(limit as string))

      return ResponseUtil.success(res, similarDocuments, "Similar documents retrieved successfully")
    } catch (error) {
      logger.error("Error in getSimilarDocuments:", error)
      return ResponseUtil.error(res, "Failed to get similar documents")
    }
  }
}
