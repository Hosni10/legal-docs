import mongoose, { Schema, type Document, type Types } from "mongoose"

// Fatwa specific interface
export interface IFatwa extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  fatwaNumber: string
  year: number
  issuingAuthority: {
    name: string
    location?: string
  }
  issuedDate: Date
  requestDate?: Date
  scholar: {
    name: string
    title: string
    qualifications?: string[]
  }
  requestor: {
    name?: string
    type: "individual" | "organization" | "government" | "anonymous"
    location?: string
  }
  subject: string
  question: string
  answer: string
  evidence: Array<{
    source: "quran" | "hadith" | "ijma" | "qiyas" | "scholarly_opinion"
    text: string
    reference: string
    relevance: string
  }>
  methodology: string[]
  relatedFatwas: Array<{
    fatwaNumber: string
    relationship: "supports" | "contradicts" | "clarifies" | "updates"
    description?: string
  }>
  keywords: string[]
  topics: string[]
  jurisdiction: string[]
  language: string
  status: "active" | "superseded" | "withdrawn" | "under_review"
  confidenceLevel: "definitive" | "probable" | "possible" | "weak"
  createdAt: Date
  updatedAt: Date
}

// Fatwa Schema
const FatwaSchema = new Schema<IFatwa>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      unique: true,
      index: true,
    },
    fatwaNumber: {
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
    issuingAuthority: {
      name: {
        type: String,
        required: true,
        trim: true,
        index: true,
      },

      location: {
        type: String,
        trim: true,
      },
    },
    issuedDate: {
      type: Date,
      required: true,
      index: true,
    },
    requestDate: {
      type: Date,
      index: true,
    },
    scholar: {
      name: {
        type: String,
        required: true,
        trim: true,
        index: true,
      },
      title: {
        type: String,
        required: true,
        trim: true,
      },
      qualifications: [
        {
          type: String,
          trim: true,
        },
      ],
    },
    requestor: {
      name: {
        type: String,
        trim: true,
      },
      type: {
        type: String,
        enum: ["individual", "organization", "government", "anonymous"],
        required: true,
      },
      location: {
        type: String,
        trim: true,
      },
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
      index: true,
    },
    question: {
      type: String,
      required: true,
    },
    answer: {
      type: String,
      required: true,
    },
    evidence: [
      {
        source: {
          type: String,
          enum: ["quran", "hadith", "ijma", "qiyas", "scholarly_opinion"],
          required: true,
        },
        text: {
          type: String,
          required: true,
        },
        reference: {
          type: String,
          required: true,
          trim: true,
        },
        relevance: {
          type: String,
          required: true,
          trim: true,
        },
      },
    ],
    methodology: [
      {
        type: String,
        trim: true,
      },
    ],
    relatedFatwas: [
      {
        fatwaNumber: {
          type: String,
          required: true,
          trim: true,
        },
        relationship: {
          type: String,
          enum: ["supports", "contradicts", "clarifies", "updates"],
          required: true,
        },
        description: {
          type: String,
          trim: true,
        },
      },
    ],
    keywords: [
      {
        type: String,
        trim: true,
        lowercase: true,
        index: true,
      },
    ],
    topics: [
      {
        type: String,
        trim: true,
        index: true,
      },
    ],
    jurisdiction: [
      {
        type: String,
        trim: true,
        index: true,
      },
    ],
    language: {
      type: String,
      default: "arabic",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "superseded", "withdrawn", "under_review"],
      default: "active",
      index: true,
    },
    confidenceLevel: {
      type: String,
      enum: ["definitive", "probable", "possible", "weak"],
      default: "probable",
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "fatwas",
  },
)

// Compound indexes
FatwaSchema.index({ fatwaNumber: 1, year: 1 }, { unique: true })
FatwaSchema.index({ "issuingAuthority.name": 1, "issuingAuthority.type": 1 })
FatwaSchema.index({ issuedDate: -1, status: 1 })
FatwaSchema.index({ topics: 1, status: 1 })
FatwaSchema.index({ "scholar.name": 1, issuedDate: -1 })

export const FatwaModel = mongoose.model<IFatwa>("Fatwa", FatwaSchema)
