import { DocumentModel } from "./document.model"
import { FatwaModel } from "./fatwa.model"
import { JudgmentModel } from "./judgment.model"
import { LegislationModel } from "./legislation.model"

// Export all models
export { DocumentModel, DocumentType, DocumentStatus, IDocument } from "./document.model"
export { LegislationModel, ILegislation } from "./legislation.model"
export { JudgmentModel, IJudgment } from "./judgment.model"
export { FatwaModel, IFatwa } from "./fatwa.model"

// Model registry for dynamic access
export const ModelRegistry = {
  Document: DocumentModel,
  Legislation: LegislationModel,
  Judgment: JudgmentModel,
  Fatwa: FatwaModel,
}

// Type mapping
export const DocumentTypeModelMap = {
  legislation: LegislationModel,
  judgment: JudgmentModel,
  fatwa: FatwaModel,
}
