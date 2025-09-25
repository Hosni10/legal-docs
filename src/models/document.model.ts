import mongoose, { Schema, type Document, type Types } from "mongoose"

// Enums for document types
export enum DocumentType {
  LEGISLATION = "legislation",
  JUDGMENT = "judgment",
  FATWA = "fatwa",
}

export enum DocumentStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
  ARCHIVED = "archived",
}

// Base Document Interface
export interface IDocument extends Document {
  _id: Types.ObjectId
  title: string
  type: DocumentType
  status: DocumentStatus
  content: string
  originalFileName: string
  fileSize: number
  language: string
  publishedDate?: Date
  source?: string
  metadata: {
    extractedAt: Date
    extractionMethod: string
    confidence: number
    processingTime: number
  }
  searchableText: string
  createdAt: Date
  updatedAt: Date
}

// Core Document Schema
const DocumentSchema = new Schema<IDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(DocumentType),
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(DocumentStatus),
      default: DocumentStatus.DRAFT,
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    originalFileName: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    language: {
      type: String,
      default: "arabic",
      index: true,
    },
    publishedDate: {
      type: Date,
      index: true,
    },
    source: {
      type: String,
      trim: true,
    },
    metadata: {
      extractedAt: {
        type: Date,
        default: Date.now,
      },
      extractionMethod: {
        type: String,
        required: true,
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1,
        default: 0,
      },
      processingTime: {
        type: Number,
        default: 0,
      },
    },
    searchableText: {
      type: String,
    },
  },
  {
    timestamps: true,
    collection: "documents",
  },
)

// Indexes for better performance
DocumentSchema.index({ type: 1, status: 1 })
DocumentSchema.index({ publishedDate: -1 })
DocumentSchema.index({ "metadata.extractedAt": -1 })
// Text index with language override completely disabled
DocumentSchema.index(
  { title: "text", searchableText: "text" },
  {
    weights: {
      title: 10,
      searchableText: 5,
    },
    name: "document_text_index",
    default_language: "none",
    language_override: "__disabled__",
  },
)

// Pre-save middleware to generate searchable text
DocumentSchema.pre("save", function (next) {
  if (this.isModified("content") || this.isModified("title")) {
    this.searchableText = `${this.title} ${this.content}`.toLowerCase()
  }
  next()
})

// Static methods
DocumentSchema.statics.findByType = function (type: DocumentType) {
  return this.find({ type, status: DocumentStatus.PUBLISHED })
}

DocumentSchema.statics.searchDocuments = function (query: string, type?: DocumentType) {
  const searchQuery: any = {
    $text: { $search: query },
    status: DocumentStatus.PUBLISHED,
  }

  if (type) {
    searchQuery.type = type
  }

  return this.find(searchQuery, { score: { $meta: "textScore" } }).sort({ score: { $meta: "textScore" } })
}

export const DocumentModel = mongoose.model<IDocument>("Document", DocumentSchema)
