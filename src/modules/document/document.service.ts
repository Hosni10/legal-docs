import { DocumentModel, DocumentType, DocumentStatus, DocumentTypeModelMap } from "../../models"
import { Types } from "mongoose"

interface DocumentFilters {
  type?: string
  status?: string
  language?: string
}

interface PaginationOptions {
  page: number
  limit: number
}

interface SortOptions {
  [key: string]: 1 | -1
}

export class DocumentService {
  /**
   * Get documents with filtering, pagination, and sorting
   */
  public async getDocuments(filters: DocumentFilters, pagination: PaginationOptions, sort: SortOptions) {
    const query: any = {}

    // Apply filters
    if (filters.type && Object.values(DocumentType).includes(filters.type as DocumentType)) {
      query.type = filters.type
    }

    if (filters.status && Object.values(DocumentStatus).includes(filters.status as DocumentStatus)) {
      query.status = filters.status
    }

    if (filters.language) {
      query.language = filters.language
    }

    // Calculate skip value
    const skip = (pagination.page - 1) * pagination.limit

    // Execute query with pagination
    const [documents, total] = await Promise.all([
      DocumentModel.find(query)
        .sort(sort)
        .skip(skip)
        .limit(pagination.limit)
        .select("-content -searchableText") // Exclude large text fields
        .lean(),
      DocumentModel.countDocuments(query),
    ])

    const totalPages = Math.ceil(total / pagination.limit)

    return {
      documents,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages,
      },
    }
  }

  /**
   * Get document by ID with optional type-specific details
   */
  public async getDocumentById(id: string, includeSpecific = true) {
    if (!Types.ObjectId.isValid(id)) {
      return null
    }

    const document = await DocumentModel.findById(id).lean()
    if (!document) {
      return null
    }

    if (!includeSpecific) {
      return document
    }

    // Get type-specific details
    const SpecificModel = DocumentTypeModelMap[document.type]
    if (SpecificModel) {
      const specificData = await SpecificModel.findOne({ documentId: document._id }).lean()
      return {
        ...document,
        specificData,
      }
    }

    return document
  }

  /**
   * Get documents by type with type-specific details
   */
  public async getDocumentsByType(type: DocumentType, pagination: PaginationOptions, sort: SortOptions) {
    const skip = (pagination.page - 1) * pagination.limit

    // Get base documents
    const [documents, total] = await Promise.all([
      DocumentModel.find({ type, status: DocumentStatus.PUBLISHED })
        .sort(sort)
        .skip(skip)
        .limit(pagination.limit)
        .select("-content -searchableText")
        .lean(),
      DocumentModel.countDocuments({ type, status: DocumentStatus.PUBLISHED }),
    ])

    // Get type-specific details
    const SpecificModel = DocumentTypeModelMap[type]
    if (SpecificModel) {
      const documentIds = documents.map((doc) => doc._id)
      const specificData = await SpecificModel.find({ documentId: { $in: documentIds } }).lean()

      // Map specific data to documents
      const specificDataMap = new Map()
      specificData.forEach((data) => {
        specificDataMap.set(data.documentId.toString(), data)
      })

      const enrichedDocuments = documents.map((doc) => ({
        ...doc,
        specificData: specificDataMap.get(doc._id.toString()),
      }))

      return {
        documents: enrichedDocuments,
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages: Math.ceil(total / pagination.limit),
        },
      }
    }

    return {
      documents,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    }
  }

  /**
   * Get document statistics
   */
  public async getDocumentStats() {
    const [totalDocuments, documentsByType, documentsByStatus, recentDocuments] = await Promise.all([
      DocumentModel.countDocuments(),
      DocumentModel.aggregate([{ $group: { _id: "$type", count: { $sum: 1 } } }]),
      DocumentModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      DocumentModel.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, // Last 30 days
      }),
    ])

    return {
      total: totalDocuments,
      byType: documentsByType.reduce((acc, item) => {
        acc[item._id] = item.count
        return acc
      }, {}),
      byStatus: documentsByStatus.reduce((acc, item) => {
        acc[item._id] = item.count
        return acc
      }, {}),
      recentCount: recentDocuments,
    }
  }
}
