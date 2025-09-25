import { Router } from "express"
import { SearchController } from "./search.controller"
import { SearchValidation } from "./search.validation"

const router = Router()
const searchController = new SearchController()
const searchValidation = new SearchValidation()

// GET /search - Basic text search
router.get("/", searchValidation.validateSearch, searchController.searchDocuments)

// GET /search/advanced - Advanced search with multiple criteria
router.get("/advanced", searchValidation.validateAdvancedSearch, searchController.advancedSearch)

// GET /search/suggestions - Get search suggestions
router.get("/suggestions", searchValidation.validateSuggestions, searchController.getSearchSuggestions)

// GET /search/similar/:id - Get similar documents
router.get("/similar/:id", searchValidation.validateDocumentId, searchController.getSimilarDocuments)

export default router
