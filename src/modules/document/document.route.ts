import { Router } from "express"
import { DocumentController } from "./document.controller"
import { DocumentValidation } from "./document.validation"

const router = Router()
const documentController = new DocumentController()
const documentValidation = new DocumentValidation()

// GET /documents - Get all documents with filtering and pagination
router.get("/", documentValidation.validateGetDocuments, documentController.getDocuments)

// GET /documents/stats - Get document statistics
router.get("/stats", documentController.getDocumentStats)

// GET /documents/type/:type - Get documents by type
router.get(
  "/type/:type",
  documentValidation.validateDocumentType,
  documentValidation.validatePagination,
  documentController.getDocumentsByType,
)

// GET /documents/:id - Get document by ID
router.get("/:id", documentValidation.validateDocumentId, documentController.getDocumentById)

export default router
