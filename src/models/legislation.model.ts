import mongoose, { Schema, type Document, type Types } from "mongoose"

// Legislation specific interface (renamed to ILaw for consistency)
export interface ILegislation extends Document {
  _id: Types.ObjectId
  documentId: Types.ObjectId
  lawNumber: string
  issuanceDate: Date
  publicationDate: Date
  effectiveDate: Date
  officialGazette: {
    number?: string
    supplement?: string
    part?: string
  }
  issuingAuthority: string
  signature: {
    name?: string
    title?: string
  }
  preamble: string
  articles: Array<{
    articleNumber: string
    content: string
    amendments?: Array<{
      date: Date
      description: string
      amendingLaw: string
    }>
  }>
  lawType: 'قانون' | 'مرسوم بقانون' | 'لائحة تنفيذية' | 'قرار جمهوري' | 'قرار وزاري'
  subject: string
  category: 'مدني' | 'جنائي' | 'تجاري' | 'إداري' | 'دستوري' | 'مالي' | 'عمل' | 'أخرى'
  relatedLaws: Array<{
    lawNumber: string
    year: number
    relationship: string
  }>
  amendments: Array<{
    amendingLaw: {
      number: string
      year: number
    }
    date: Date
    description: string
    affectedArticles: string[]
  }>
  createdAt: Date
  updatedAt: Date
}

// Legislation Schema
const LegislationSchema = new Schema<ILegislation>(
  {
    // Reference to core document
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      unique: true
    },
    
    // Law Identification (based on header structure)
    lawNumber: {
      type: String,
      required: true,
      trim: true // e.g., "1"
    },
    
    // Dates (extracted from header)
    issuanceDate: {
      type: Date,
      required: true // الصادر بتاريخ
    },
    publicationDate: {
      type: Date,
      required: true // نشر بتاريخ
    },
    effectiveDate: {
      type: Date,
      required: true // يعمل به إعتباراً من
    },
    
    // Official Gazette (الجريدة الرسمية)
    officialGazette: {
      number: String, // e.g., "3"
      supplement: String, // مكرر
      part: String // e.g., "(هـ)"
    },
    
    // Authority and Signature (based on document structure)
    issuingAuthority: {
      type: String,
      default: 'رئيس الجمهورية'
    },
    signature: {
      name: String, // e.g., "عبد الفتاح السيسي"
      title: String // e.g., "رئيس الجمهورية"
    },
    
    // Preamble (الديباجة) - standard legal opening
    preamble: {
      type: String,
      required: true // e.g., "باسم الشعب، رئيس الجمهورية، قرر مجلس النواب القانون الآتي نصه، وقد أصدرناه:"
    },
    
    // Articles (المواد) - structured content
    articles: [{
      articleNumber: {
        type: String,
        required: true // e.g., "1", "2", "3", "4"
      },
      content: {
        type: String,
        required: true // Full article text content
      },
      // Track any amendments to this specific article
      amendments: [{
        date: Date,
        description: String,
        amendingLaw: String
      }]
    }],
    
    // Law Type
    lawType: {
      type: String,
      enum: ['قانون', 'مرسوم بقانون', 'لائحة تنفيذية', 'قرار جمهوري', 'قرار وزاري'],
      default: 'قانون'
    },
    
    // Subject Matter
    subject: {
      type: String,
      required: true
    },
    category: {
      type: String,
      enum: ['مدني', 'جنائي', 'تجاري', 'إداري', 'دستوري', 'مالي', 'عمل', 'أخرى']
    },
    
    // Related Laws
    relatedLaws: [{
      lawNumber: String,
      year: Number,
      relationship: String // يعدل، يلغي، يستبدل
    }],
    
  },
  {
    timestamps: true,
    collection: 'laws'
  }
)

// Compound indexes
// Use compound unique index on lawNumber + issuance year to avoid conflicts across years
LegislationSchema.index(
  { lawNumber: 1, issuanceDate: 1 },
  { unique: true, partialFilterExpression: { lawNumber: { $type: 'string' }, issuanceDate: { $type: 'date' } } }
)
LegislationSchema.index({ issuingAuthority: 1, lawType: 1 })
LegislationSchema.index({ effectiveDate: -1, category: 1 })
LegislationSchema.index({ issuanceDate: -1, lawType: 1 })
LegislationSchema.index({ subject: "text", preamble: "text", "articles.content": "text" })

export const LegislationModel = mongoose.model<ILegislation>("Legislation", LegislationSchema)

