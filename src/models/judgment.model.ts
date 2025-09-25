import mongoose, { Schema, type Document, type Types } from "mongoose"

// Judgment specific interface
export interface IJudgment extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  court: string
  courtType: 'مدني' | 'جنائي' | 'إداري' | 'دستوري' | 'عسكري' | 'أخرى'
  caseNumber: string
  sessionDate: Date
  technicalOffice: {
    volume?: number
    partNumber?: number
    pageNumber?: number
    ruleNumber?: number
  }
  referenceNumber?: string
  courtComposition: string
  legalPrinciples: Array<{
    principleNumber?: number
    title: string
    content: string
  }>
  facts: string
  reasoning: string
  createdAt: Date
  updatedAt: Date
}

// Judgment Schema
const JudgmentSchema = new Schema<IJudgment>(
  {
    // Reference to core document
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      unique: true
    },
    court: {
      type: String,
      required: true,
      trim: true
    },
    courtType: {
      type: String,
      required: true,
      enum: ['مدني', 'جنائي', 'إداري', 'دستوري', 'عسكري', 'أخرى']
    },
    
    // Case Details
    caseNumber: {
      type: String,
      required: true,
      trim: true
    },
    sessionDate: {
      type: Date,
      required: true
    },
    
    // Technical Office Information
    technicalOffice: {
      volume: Number,
      partNumber: Number,
      pageNumber: Number,
      ruleNumber: Number
    },
    
    // Reference Number
    referenceNumber: {
      type: String,
      trim: true
    },
    
    // Court Composition (الهيئة)
    courtComposition: {
      type: String,
      required: true,
      trim: true
    },
    
    // Legal Principles (المبادئ القانونية)
    legalPrinciples: [{
      principleNumber: Number,
      title: {
        type: String,
        required: true
      },
      content: {
        type: String,
        required: true
      },
    }],
    
    // Facts (الوقائع)
    facts: {
      type: String,
      required: true
    },
    
    // Reasoning (الحيثيات)
    reasoning: {
      type: String,
      required: true
    }
  },
  {
    timestamps: true,
    collection: 'judgments'
  }
)

// Compound indexes
JudgmentSchema.index({ caseNumber: 1 }, { unique: true })
JudgmentSchema.index({ court: 1, courtType: 1 })
JudgmentSchema.index({ sessionDate: -1, courtType: 1 })
JudgmentSchema.index({ "technicalOffice.volume": 1, "technicalOffice.ruleNumber": 1 })
JudgmentSchema.index({ facts: "text", reasoning: "text", "legalPrinciples.content": "text" })

export const JudgmentModel = mongoose.model<IJudgment>("Judgment", JudgmentSchema)
