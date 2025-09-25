import mongoose, { Schema, type Document, type Types } from "mongoose"

// Judgment specific interface
export interface IJudgment extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  caseNumber: string
  year: number
  court: {
    name: string
    level: "supreme" | "appeal" | "first_instance" | "administrative" | "constitutional"
    location?: string
  }
  judgmentDate: Date
  sessionDate?: Date
  judges: Array<{
    name: string
    role: "president" | "member" | "rapporteur"
  }>
  parties: {
    plaintiffs: Array<{
      name: string
      type: "individual" | "company" | "government" | "organization"
      representative?: string
    }>
    defendants: Array<{
      name: string
      type: "individual" | "company" | "government" | "organization"
      representative?: string
    }>
  }
  caseType: string
  subject: string
  facts: string
  legalPrinciples: string[]
  reasoning: string
  ruling: string
  costs?: {
    amount: number
    currency: string
    paidBy: "plaintiff" | "defendant" | "shared"
  }
  references: Array<{
    type: "law" | "precedent" | "regulation" | "constitution"
    citation: string
    relevance: string
  }>
  keywords: string[]
  precedentValue: "binding" | "persuasive" | "none"
  status: "final" | "appealed" | "under_review" | "overturned"
  createdAt: Date
  updatedAt: Date
}

// Judgment Schema
const JudgmentSchema = new Schema<IJudgment>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      unique: true,
      index: true,
    },
    caseNumber: {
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
    court: {
      name: {
        type: String,
        required: true,
        trim: true,
        index: true,
      },
      level: {
        type: String,
        enum: ["supreme", "appeal", "first_instance", "administrative", "constitutional"],
        required: true,
        index: true,
      },
      location: {
        type: String,
        trim: true,
      },
    },
    judgmentDate: {
      type: Date,
      required: true,
      index: true,
    },
    sessionDate: {
      type: Date,
      index: true,
    },
    judges: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },
        role: {
          type: String,
          enum: ["president", "member", "rapporteur"],
          required: true,
        },
      },
    ],
    parties: {
      plaintiffs: [
        {
          name: {
            type: String,
            required: true,
            trim: true,
          },
          type: {
            type: String,
            enum: ["individual", "company", "government", "organization"],
            required: true,
          },
          representative: {
            type: String,
            trim: true,
          },
        },
      ],
      defendants: [
        {
          name: {
            type: String,
            required: true,
            trim: true,
          },
          type: {
            type: String,
            enum: ["individual", "company", "government", "organization"],
            required: true,
          },
          representative: {
            type: String,
            trim: true,
          },
        },
      ],
    },
    caseType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    facts: {
      type: String,
      required: true,
    },
    legalPrinciples: [
      {
        type: String,
        trim: true,
      },
    ],
    reasoning: {
      type: String,
      required: true,
    },
    ruling: {
      type: String,
      required: true,
    },
    costs: {
      amount: {
        type: Number,
        min: 0,
      },
      currency: {
        type: String,
        default: "EGP",
      },
      paidBy: {
        type: String,
        enum: ["plaintiff", "defendant", "shared"],
      },
    },
    references: [
      {
        type: {
          type: String,
          enum: ["law", "precedent", "regulation", "constitution"],
          required: true,
        },
        citation: {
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
    keywords: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    precedentValue: {
      type: String,
      enum: ["binding", "persuasive", "none"],
      default: "none",
      index: true,
    },
    status: {
      type: String,
      enum: ["final", "appealed", "under_review", "overturned"],
      default: "final",
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "judgments",
  },
)

// Compound indexes
JudgmentSchema.index({ caseNumber: 1, year: 1 }, { unique: true })
JudgmentSchema.index({ "court.name": 1, "court.level": 1 })
JudgmentSchema.index({ judgmentDate: -1, "court.level": 1 })
JudgmentSchema.index({ caseType: 1, precedentValue: 1 })
JudgmentSchema.index({ keywords: 1 })

export const JudgmentModel = mongoose.model<IJudgment>("Judgment", JudgmentSchema)
