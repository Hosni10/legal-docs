import mongoose, { Schema, type Document, type Types } from "mongoose"

// Fatwa specific interface
export interface IFatwa extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  fatwaNumber: string
  fileNumber?: string
  issuanceDate: Date
  sessionDate: Date
  requestingAuthority: {
    name: string
    title?: string
    ministry?: string
    department?: string
  }
  subject: string
  facts: string
  legalApplication: string
  opinion: string
  fatwaType: 'إدارية' | 'مدنية' | 'تجارية' | 'دستورية' | 'مالية' | 'أخرى'
  createdAt: Date
  updatedAt: Date
}

// Fatwa Schema
const FatwaSchema = new Schema<IFatwa>(
  {
    // Reference to core document
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      unique: true
    },
    
    // Fatwa Details
    fatwaNumber: {
      type: String,
      required: true,
      trim: true
    },
    fileNumber: {
      type: String,
      trim: true
    },
    
    // Dates
    issuanceDate: {
      type: Date,
      required: true
    },
    sessionDate: {
      type: Date,
      required: true
    },
    
    // Requesting Authority (الجهة)
    requestingAuthority: {
      name: {
        type: String,
        required: true
      },
      title: String,
      ministry: String,
      department: String
    },
    
    // Subject (موضوع الفتوى)
    subject: {
      type: String,
      required: true,
      trim: true
    },
    
    // Facts (الوقائع)
    facts: {
      type: String,
      required: true
    },
    
    // Legal Application (التطبيق)
    legalApplication: {
      type: String,
      required: true
    },
    
    // Opinion/Ruling (الرأي)
    opinion: {
      type: String,
      required: true
    },
    
    // Fatwa Type
    fatwaType: {
      type: String,
      enum: ['إدارية', 'مدنية', 'تجارية', 'دستورية', 'مالية', 'أخرى'],
      default: 'إدارية'
    }
  },
  {
    timestamps: true,
    collection: 'fatwas'
  }
)

// Compound indexes
FatwaSchema.index({ fatwaNumber: 1 }, { unique: true })
FatwaSchema.index({ "requestingAuthority.name": 1, "requestingAuthority.ministry": 1 })
FatwaSchema.index({ issuanceDate: -1, fatwaType: 1 })
FatwaSchema.index({ subject: "text", facts: "text", opinion: "text" })
FatwaSchema.index({ sessionDate: -1, fatwaType: 1 })

export const FatwaModel = mongoose.model<IFatwa>("Fatwa", FatwaSchema)
