import { DocumentModel, DocumentType, DocumentStatus } from "../../models"
import { Types } from "mongoose"

interface SearchOptions {
  query: string
  type?: string
  page: number
  limit: number
  minScore: number
  sortBy: string
}

interface AdvancedSearchCriteria {
  query?: string
  type?: string
  dateFrom?: Date
  dateTo?: Date
  tags?: string[]
  page: number
  limit: number
  minScore: number
}

export class SearchService {
  /**
   * Search documents using MongoDB text search
   */
  public async searchDocuments(options: SearchOptions) {
    const { query, type, page, limit, minScore, sortBy } = options

    // Build search query
    const searchQuery: any = {
      $text: { $search: query },
      status: DocumentStatus.PUBLISHED,
    }

    // Add type filter if specified
    if (type && Object.values(DocumentType).includes(type as DocumentType)) {
      searchQuery.type = type
    }

    // Add minimum score filter
    if (minScore > 0) {
      searchQuery.$expr = {
        $gte: [{ $meta: "textScore" }, minScore],
      }
    }

    // Calculate skip value
    const skip = (page - 1) * limit

    // Build sort criteria
    let sortCriteria: any = {}
    if (sortBy === "relevance") {
      sortCriteria = { score: { $meta: "textScore" } }
    } else if (sortBy === "date") {
      sortCriteria = { publishedDate: -1, createdAt: -1 }
    } else {
      sortCriteria = { createdAt: -1 }
    }

    // Execute search
    const [documents, total] = await Promise.all([
      DocumentModel.find(searchQuery, { score: { $meta: "textScore" } })
        .sort(sortCriteria)
        .skip(skip)
        .limit(limit)
        .select("-content -searchableText")
        .lean(),
      DocumentModel.countDocuments(searchQuery),
    ])

    return {
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Advanced search with multiple criteria
   */
  public async advancedSearch(criteria: AdvancedSearchCriteria) {
    const { query, type, dateFrom, dateTo, tags, page, limit, minScore } = criteria

    // Build search query
    const searchQuery: any = {
      status: DocumentStatus.PUBLISHED,
    }

    // Text search
    if (query && query.trim()) {
      searchQuery.$text = { $search: query.trim() }
      if (minScore > 0) {
        searchQuery.$expr = {
          $gte: [{ $meta: "textScore" }, minScore],
        }
      }
    }

    // Type filter
    if (type && Object.values(DocumentType).includes(type as DocumentType)) {
      searchQuery.type = type
    }

    // Date range filter
    if (dateFrom || dateTo) {
      searchQuery.publishedDate = {}
      if (dateFrom) {
        searchQuery.publishedDate.$gte = dateFrom
      }
      if (dateTo) {
        searchQuery.publishedDate.$lte = dateTo
      }
    }

    // Tags filter
    if (tags && tags.length > 0) {
      searchQuery.tags = { $in: tags }
    }

    // Calculate skip value
    const skip = (page - 1) * limit

    // Build sort criteria
    const sortCriteria: any =
      query && query.trim() ? { score: { $meta: "textScore" } } : { publishedDate: -1, createdAt: -1 }

    // Execute search
    const [documents, total] = await Promise.all([
      DocumentModel.find(searchQuery, query ? { score: { $meta: "textScore" } } : {})
        .sort(sortCriteria)
        .skip(skip)
        .limit(limit)
        .select("-content -searchableText")
        .lean(),
      DocumentModel.countDocuments(searchQuery),
    ])

    return {
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Get search suggestions based on document titles and tags
   */
  public async getSearchSuggestions(query: string, limit: number) {
    const regex = new RegExp(query, "i")

    // Get suggestions from titles
    const titleSuggestions = await DocumentModel.find({
      title: regex,
      status: DocumentStatus.PUBLISHED,
    })
      .select("title")
      .limit(limit)
      .lean()

    // Get suggestions from tags
    const tagSuggestions = await DocumentModel.find({
      tags: regex,
      status: DocumentStatus.PUBLISHED,
    })
      .select("tags")
      .limit(limit)
      .lean()

    // Combine and deduplicate suggestions
    const suggestions = new Set<string>()

    // Add title suggestions
    titleSuggestions.forEach((doc) => {
      if (doc.title.toLowerCase().includes(query.toLowerCase())) {
        suggestions.add(doc.title)
      }
    })

    // Add tag suggestions
    tagSuggestions.forEach((doc) => {
      doc.tags.forEach((tag) => {
        if (tag.toLowerCase().includes(query.toLowerCase())) {
          suggestions.add(tag)
        }
      })
    })

    return Array.from(suggestions).slice(0, limit)
  }

  /**
   * Get similar documents based on tags and content similarity
   */
  public async getSimilarDocuments(documentId: string, limit: number) {
    if (!Types.ObjectId.isValid(documentId)) {
      return []
    }

    // Get the source document
    const sourceDocument = await DocumentModel.findById(documentId).select("type tags title").lean()

    if (!sourceDocument) {
      return []
    }

    // Find similar documents
    const similarQuery: any = {
      _id: { $ne: sourceDocument._id },
      status: DocumentStatus.PUBLISHED,
      type: sourceDocument.type, // Same document type
    }

    // If source document has tags, find documents with similar tags
    if (sourceDocument.tags && sourceDocument.tags.length > 0) {
      similarQuery.tags = { $in: sourceDocument.tags }
    }

    const similarDocuments = await DocumentModel.find(similarQuery)
      .select("-content -searchableText")
      .limit(limit)
      .lean()

    // Calculate similarity scores based on common tags
    const documentsWithScores = similarDocuments.map((doc) => {
      const commonTags = doc.tags.filter((tag) => sourceDocument.tags.includes(tag))
      const similarity = commonTags.length / Math.max(doc.tags.length, sourceDocument.tags.length, 1)

      return {
        ...doc,
        similarityScore: similarity,
      }
    })

    // Sort by similarity score
    documentsWithScores.sort((a, b) => b.similarityScore - a.similarityScore)

    return documentsWithScores
  }

  /**
   * Get popular search terms (could be implemented with search analytics)
   */
  public async getPopularSearchTerms(limit = 10) {
    // This would typically be implemented with search analytics
    // For now, return most common tags as popular terms
    const popularTags = await DocumentModel.aggregate([
      { $match: { status: DocumentStatus.PUBLISHED } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ])

    return popularTags.map((item) => ({
      term: item._id,
      count: item.count,
    }))
  }
}
