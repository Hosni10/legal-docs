import mongoose, { Schema, type Document, type Types } from "mongoose"

// Legislation specific interface
export interface ILegislation extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  lawNumber: string
  year: number
  issuedDate: Date
  effectiveDate?: Date
  publishedDate?: Date
  issuingAuthority: string
  officialGazette?: {
    issue: string
    date: Date
    page?: number
  }
  subject: string
  preamble?: string
  articles: Array<{
    number: string
    title?: string
    content: string
    amendments?: Array<{
      date: Date
      description: string
      originalText?: string
      newText?: string
    }>
  }>
  status: "active" | "repealed" | "amended" | "suspended"
  createdAt: Date
  updatedAt: Date
}

// Legislation Schema
const LegislationSchema = new Schema<ILegislation>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      unique: true,
      index: true,
    },
    lawNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    year: {
      type: Number,
      required: true,
      index: true,
    },
    issuedDate: {
      type: Date,
      required: true,
      index: true,
    },
    effectiveDate: {
      type: Date,
      index: true,
    },
    publishedDate: {
      type: Date,
      index: true,
    },
    issuingAuthority: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    officialGazette: {
      issue: {
        type: String,
        trim: true,
      },
      date: Date,
      page: Number,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    preamble: {
      type: String,
      trim: true,
    },
    articles: [
      {
        number: {
          type: String,
          required: true,
          trim: true,
        },
        title: {
          type: String,
          trim: true,
        },
        content: {
          type: String,
          required: true,
        },
        amendments: [
          {
            date: {
              type: Date,
              required: true,
            },
            description: {
              type: String,
              required: true,
            },
            originalText: String,
            newText: String,
          },
        ],
      },
    ],
    status: {
      type: String,
      enum: ["active", "repealed", "amended", "suspended"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "legislations",
  },
)

// Compound indexes
LegislationSchema.index({ lawNumber: 1, year: 1 }, { unique: true })
LegislationSchema.index({ issuingAuthority: 1, year: -1 })
LegislationSchema.index({ status: 1, effectiveDate: -1 })

export const LegislationModel = mongoose.model<ILegislation>("Legislation", LegislationSchema)
