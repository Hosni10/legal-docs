import mammoth from "mammoth"
import fs from "fs/promises"
import path from "path"
import { DocumentModel, LegislationModel, JudgmentModel, FatwaModel, DocumentType } from "./src/models"
import DatabaseConfig from "./src/config/db.config"
import logger from "./src/utils/logger"

interface ParsingResult {
  success: boolean
  document?: any
  specificData?: any
  errors: string[]
  warnings: string[]
}

class DocumentParser {
  private startTime = 0
  private processingStats = {
    total: 0,
    successful: 0,
    failed: 0,
    skipped: 0,
  }

  constructor() {
    this.startTime = Date.now()
  }

  /**
   * Main parsing function - entry point
   */
  public async parseDocuments(directoryPath: string): Promise<void> {
    try {
      logger.info("Starting document parsing process...")

      // Connect to database
      const dbConfig = DatabaseConfig.getInstance()
      await dbConfig.connect()

      // Get all DOCX files from directory
      const files = await this.getDocxFiles(directoryPath)
      logger.info(`Found ${files.length} DOCX files to process`)

      // Process each file
      for (const filePath of files) {
        await this.processFile(filePath)
      }

      // Log final statistics
      this.logFinalStats()
    } catch (error) {
      logger.error("Document parsing failed:", error)
      throw error
    }
  }

  /**
   * Get all DOCX files from directory
   */
  private async getDocxFiles(directoryPath: string): Promise<string[]> {
    try {
      const files = await fs.readdir(directoryPath)
      return files
        .filter((file) => path.extname(file).toLowerCase() === ".docx")
        .map((file) => path.join(directoryPath, file))
    } catch (error) {
      logger.error(`Error reading directory ${directoryPath}:`, error)
      throw error
    }
  }

  /**
   * Process a single file
   */
  private async processFile(filePath: string): Promise<void> {
    const fileName = path.basename(filePath)
    const processingStartTime = Date.now()

    try {
      logger.info(`Processing file: ${fileName}`)
      this.processingStats.total++

      // Check if file already exists in database
      const existingDoc = await DocumentModel.findOne({ originalFileName: fileName })
      if (existingDoc) {
        logger.info(`File ${fileName} already exists, skipping...`)
        this.processingStats.skipped++
        return
      }

      // Extract text from DOCX
      const extractedText = await this.extractTextFromDocx(filePath)

      // Determine document type
      const documentType = this.determineDocumentType(extractedText, fileName)

      // Parse document based on type
      const parsingResult = await this.parseByType(extractedText, documentType, fileName)

      if (parsingResult.success) {
        // Save to database
        await this.saveToDatabase(parsingResult, filePath, processingStartTime)
        this.processingStats.successful++
        logger.info(`Successfully processed: ${fileName}`)
      } else {
        this.processingStats.failed++
        logger.error(`Failed to process ${fileName}:`, parsingResult.errors)
      }
    } catch (error) {
      this.processingStats.failed++
      logger.error(`Error processing file ${fileName}:`, error)
    }
  }

  /**
   * Extract text from DOCX file using mammoth
   */
  private async extractTextFromDocx(filePath: string): Promise<string> {
    try {
      const buffer = await fs.readFile(filePath)
      const result = await mammoth.extractRawText({ buffer })

      if (result.messages.length > 0) {
        logger.warn(`Mammoth warnings for ${path.basename(filePath)}:`, result.messages)
      }

      return result.value
    } catch (error) {
      logger.error(`Error extracting text from ${filePath}:`, error)
      throw error
    }
  }

  /**
   * Determine document type based on content and filename
   */
  private determineDocumentType(content: string, fileName: string): DocumentType {
    const contentLower = content.toLowerCase()
    const fileNameLower = fileName.toLowerCase()

    // Check for legislation indicators
    if (this.isLegislation(contentLower, fileNameLower)) {
      return DocumentType.LEGISLATION
    }

    // Check for judgment indicators
    if (this.isJudgment(contentLower, fileNameLower)) {
      return DocumentType.JUDGMENT
    }

    // Check for fatwa indicators
    if (this.isFatwa(contentLower, fileNameLower)) {
      return DocumentType.FATWA
    }

    // Default to legislation if uncertain
    logger.warn(`Could not determine document type for ${fileName}, defaulting to legislation`)
    return DocumentType.LEGISLATION
  }

  /**
   * Check if document is legislation
   */
  private isLegislation(content: string, fileName: string): boolean {
    const legislationKeywords = [
      "قانون",
      "مرسوم",
      "لائحة",
      "قرار",
      "جمهورية مصر العربية",
      "رئيس الجمهورية",
      "مجلس النواب",
      "الجريدة الرسمية",
      "يعمل به",
      "ينشر",
      "المادة",
      "الباب",
      "الفصل",
    ]

    const fileNameKeywords = ["قانون", "law", "مرسوم", "decree"]

    return (
      this.containsKeywords(content, legislationKeywords, 3) || this.containsKeywords(fileName, fileNameKeywords, 1)
    )
  }

  /**
   * Check if document is judgment
   */
  private isJudgment(content: string, fileName: string): boolean {
    const judgmentKeywords = [
      "محكمة",
      "حكم",
      "قضية",
      "طعن",
      "استئناف",
      "نقض",
      "المحكمة",
      "القاضي",
      "المستشار",
      "الحكم",
      "الطاعن",
      "المطعون ضده",
      "الدائرة",
      "الجلسة",
      "برئاسة",
    ]

    const fileNameKeywords = ["حكم", "judgment", "محكمة", "court", "طعن"]

    return this.containsKeywords(content, judgmentKeywords, 3) || this.containsKeywords(fileName, fileNameKeywords, 1)
  }

  /**
   * Check if document is fatwa
   */
  private isFatwa(content: string, fileName: string): boolean {
    const fatwaKeywords = [
      "فتوى",
      "دار الإفتاء",
      "المفتي",
      "سؤال",
      "جواب",
      "الإفتاء",
      "فضيلة",
      "الشيخ",
      "السؤال",
      "الجواب",
      "الحكم الشرعي",
      "الدليل",
      "المراجع",
    ]

    const fileNameKeywords = ["فتوى", "fatwa", "إفتاء", "مفتي"]

    return this.containsKeywords(content, fatwaKeywords, 2) || this.containsKeywords(fileName, fileNameKeywords, 1)
  }

  /**
   * Check if text contains minimum number of keywords
   */
  private containsKeywords(text: string, keywords: string[], minCount: number): boolean {
    let count = 0
    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        count++
        if (count >= minCount) return true
      }
    }
    return false
  }

  /**
   * Parse document based on its type
   */
  private async parseByType(content: string, type: DocumentType, fileName: string): Promise<ParsingResult> {
    switch (type) {
      case DocumentType.LEGISLATION:
        return this.parseLegislation(content, fileName)
      case DocumentType.JUDGMENT:
        return this.parseJudgment(content, fileName)
      case DocumentType.FATWA:
        return this.parseFatwa(content, fileName)
      default:
        return {
          success: false,
          errors: [`Unknown document type: ${type}`],
          warnings: [],
        }
    }
  }

  /**
   * Parse legislation document
   */
  private parseLegislation(content: string, fileName: string): ParsingResult {
    const errors: string[] = []
    const warnings: string[] = []

    try {
      // Extract title
      const title = this.extractTitle(content) || fileName.replace(".docx", "")

      // Extract law number and year
      const lawNumberMatch = content.match(/قانون\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/)
      const lawNumber = lawNumberMatch ? lawNumberMatch[1] : ""
      const year = lawNumberMatch ? Number.parseInt(lawNumberMatch[2]) : new Date().getFullYear()

      if (!lawNumber) {
        warnings.push("Could not extract law number")
      }

      // Extract issuing authority
      const issuingAuthority = this.extractIssuingAuthority(content) || "غير محدد"

      // Extract dates
      const issuedDate = this.extractIssuedDate(content) || new Date()
      const publishedDate = this.extractPublishedDate(content)

      // Extract subject
      const subject = this.extractSubject(content) || title

      // Extract articles
      const articles = this.extractArticles(content)

      const specificData = {
        lawNumber,
        year,
        issuedDate,
        publishedDate,
        issuingAuthority,
        subject,
        articles,
        amendments: [],
        relatedLaws: [],
        status: "active",
      }

      return {
        success: true,
        document: { title, content, type: DocumentType.LEGISLATION },
        specificData,
        errors,
        warnings,
      }
    } catch (error: any) {
      errors.push(`Error parsing legislation: ${error.message}`)
      return { success: false, errors, warnings }
    }
  }

  /**
   * Parse judgment document
   */
  private parseJudgment(content: string, fileName: string): ParsingResult {
    const errors: string[] = []
    const warnings: string[] = []

    try {
      // Extract title
      const title = this.extractTitle(content) || fileName.replace(".docx", "")

      // Extract case number and year
      const caseNumberMatch = content.match(/(?:الطعن|القضية)\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/)
      const caseNumber = caseNumberMatch ? caseNumberMatch[1] : ""
      const year = caseNumberMatch ? Number.parseInt(caseNumberMatch[2]) : new Date().getFullYear()

      if (!caseNumber) {
        warnings.push("Could not extract case number")
      }

      // Extract court information
      const court = this.extractCourtInfo(content)

      // Extract judgment date
      const judgmentDate = this.extractJudgmentDate(content) || new Date()

      // Extract parties
      const parties = this.extractParties(content)

      // Extract case type and subject
      const caseType = this.extractCaseType(content) || "غير محدد"
      const subject = this.extractSubject(content) || title

      // Extract main sections
      const facts = this.extractFacts(content) || ""
      const reasoning = this.extractReasoning(content) || ""
      const ruling = this.extractRuling(content) || ""

      const specificData = {
        caseNumber,
        year,
        court,
        judgmentDate,
        parties,
        caseType,
        subject,
        facts,
        reasoning,
        ruling,
        judges: [],
        legalPrinciples: [],
        references: [],
        keywords: [],
        precedentValue: "none",
        status: "final",
      }

      return {
        success: true,
        document: { title, content, type: DocumentType.JUDGMENT },
        specificData,
        errors,
        warnings,
      }
    } catch (error: any) {
      errors.push(`Error parsing judgment: ${error.message}`)
      return { success: false, errors, warnings }
    }
  }

  /**
   * Parse fatwa document
   */
  private parseFatwa(content: string, fileName: string): ParsingResult {
    const errors: string[] = []
    const warnings: string[] = []

    try {
      // Extract title
      const title = this.extractTitle(content) || fileName.replace(".docx", "")

      // Extract fatwa number and year
      const fatwaNumberMatch = content.match(/(?:فتوى|رقم)\s+(\d+)\s+لسنة\s+(\d+)/)
      const fatwaNumber = fatwaNumberMatch ? fatwaNumberMatch[1] : ""
      const year = fatwaNumberMatch ? Number.parseInt(fatwaNumberMatch[2]) : new Date().getFullYear()

      if (!fatwaNumber) {
        warnings.push("Could not extract fatwa number")
      }

      // Extract issuing authority
      const issuingAuthority = this.extractFatwaIssuingAuthority(content)

      // Extract scholar information
      const scholar = this.extractScholarInfo(content)

      // Extract dates
      const issuedDate = this.extractIssuedDate(content) || new Date()

      // Extract subject
      const subject = this.extractSubject(content) || title

      // Extract question and answer
      const question = this.extractQuestion(content) || ""
      const answer = this.extractAnswer(content) || content

      const specificData = {
        fatwaNumber,
        year,
        issuingAuthority,
        issuedDate,
        scholar,
        requestor: { type: "anonymous" },
        subject,
        question,
        answer,
        evidence: [],
        methodology: [],
        relatedFatwas: [],
        keywords: [],
        topics: [],
        jurisdiction: ["مصر"],
        language: "arabic",
        status: "active",
        confidenceLevel: "probable",
      }

      return {
        success: true,
        document: { title, content, type: DocumentType.FATWA },
        specificData,
        errors,
        warnings,
      }
    } catch (error: any) {
      errors.push(`Error parsing fatwa: ${error.message}`)
      return { success: false, errors, warnings }
    }
  }

  // Helper extraction methods
  private extractTitle(content: string): string {
    const lines = content.split("\n").filter((line) => line.trim())
    return lines[0]?.trim() || ""
  }

  private extractIssuingAuthority(content: string): string {
    const patterns = [/رئيس الجمهورية/, /مجلس النواب/, /مجلس الوزراء/, /الوزير المختص/]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) return match[0]
    }

    return "غير محدد"
  }

  private extractIssuedDate(content: string): Date | null {
    const datePatterns = [
      /(\d{4})-(\d{2})-(\d{2})/,
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/,
      /بتاريخ\s+(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
    ]

    for (const pattern of datePatterns) {
      const match = content.match(pattern)
      if (match) {
        if (pattern.source.includes("-")) {
          return new Date(Number.parseInt(match[1]), Number.parseInt(match[2]) - 1, Number.parseInt(match[3]))
        } else {
          return new Date(Number.parseInt(match[3]), Number.parseInt(match[2]) - 1, Number.parseInt(match[1]))
        }
      }
    }

    return null
  }

  private extractPublishedDate(content: string): Date | null {
    const match = content.match(/نشر\s+بتاريخ\s+(\d{4})-(\d{2})-(\d{2})/)
    if (match) {
      return new Date(Number.parseInt(match[1]), Number.parseInt(match[2]) - 1, Number.parseInt(match[3]))
    }
    return null
  }

  private extractSubject(content: string): string {
    const match = content.match(/بشأن\s+(.+?)(?:\.|$)/)
    return match ? match[1].trim() : ""
  }

  private extractArticles(content: string): Array<{ number: string; content: string }> {
    const articles: Array<{ number: string; content: string }> = []
    const articleMatches = content.matchAll(/المادة\s+(\d+)\s+(.*?)(?=المادة\s+\d+|$)/gs)

    for (const match of articleMatches) {
      articles.push({
        number: match[1],
        content: match[2].trim(),
      })
    }

    return articles
  }

  private extractCourtInfo(content: string): any {
    const courtPatterns = [
      { pattern: /محكمة النقض/, name: "محكمة النقض", level: "supreme" },
      { pattern: /محكمة الاستئناف/, name: "محكمة الاستئناف", level: "appeal" },
      { pattern: /المحكمة الدستورية/, name: "المحكمة الدستورية العليا", level: "constitutional" },
      { pattern: /المحكمة الإدارية/, name: "المحكمة الإدارية العليا", level: "administrative" },
    ]

    for (const { pattern, name, level } of courtPatterns) {
      if (pattern.test(content)) {
        return { name, level }
      }
    }

    return { name: "غير محدد", level: "first_instance" }
  }

  private extractJudgmentDate(content: string): Date | null {
    const match = content.match(/تاريخ الجلسة:\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/)
    if (match) {
      return new Date(Number.parseInt(match[3]), Number.parseInt(match[2]) - 1, Number.parseInt(match[1]))
    }
    return null
  }

  private extractParties(content: string): any {
    return {
      plaintiffs: [{ name: "الطاعن", type: "individual" }],
      defendants: [{ name: "المطعون ضده", type: "individual" }],
    }
  }

  private extractCaseType(content: string): string {
    const types = ["مدني", "جنائي", "إداري", "دستوري", "تجاري"]
    for (const type of types) {
      if (content.includes(type)) return type
    }
    return "غير محدد"
  }

  private extractFacts(content: string): string {
    const match = content.match(/الوقائع[:\s]+(.*?)(?=الحيثيات|المحكمة|$)/s)
    return match ? match[1].trim() : ""
  }

  private extractReasoning(content: string): string {
    const match = content.match(/الحيثيات[:\s]+(.*?)(?=لذلك|الحكم|$)/s)
    return match ? match[1].trim() : ""
  }

  private extractRuling(content: string): string {
    const match = content.match(/(?:لذلك|الحكم)[:\s]+(.*?)$/s)
    return match ? match[1].trim() : ""
  }

  private extractFatwaIssuingAuthority(content: string): any {
    if (content.includes("دار الإفتاء")) {
      return { name: "دار الإفتاء المصرية", type: "dar_al_ifta" }
    }
    return { name: "غير محدد", type: "individual_scholar" }
  }

  private extractScholarInfo(content: string): any {
    const scholarMatch = content.match(/(?:فضيلة|الشيخ|الدكتور)\s+([^،\n]+)/)
    return {
      name: scholarMatch ? scholarMatch[1].trim() : "غير محدد",
      title: "مفتي",
    }
  }

  private extractQuestion(content: string): string {
    const match = content.match(/(?:السؤال|سؤال)[:\s]+(.*?)(?=الجواب|جواب|$)/s)
    return match ? match[1].trim() : ""
  }

  private extractAnswer(content: string): string {
    const match = content.match(/(?:الجواب|جواب)[:\s]+(.*?)$/s)
    return match ? match[1].trim() : content
  }

  /**
   * Save parsed document to database
   */
  private async saveToDatabase(result: ParsingResult, filePath: string, processingStartTime: number): Promise<void> {
    try {
      const fileStats = await fs.stat(filePath)
      const processingTime = Date.now() - processingStartTime

      // Create base document
      const documentData = {
        ...result.document,
        originalFileName: path.basename(filePath),
        fileSize: fileStats.size,
        language: "arabic",
        status: "published",
        metadata: {
          extractedAt: new Date(),
          extractionMethod: "mammoth",
          confidence: result.warnings.length === 0 ? 0.9 : 0.7,
          processingTime,
        },
      }

      const document = new DocumentModel(documentData)
      await document.save()

      // Save type-specific data
      const specificData = {
        ...result.specificData,
        documentId: document._id,
      }

      switch (result.document.type) {
        case DocumentType.LEGISLATION:
          const legislation = new LegislationModel(specificData)
          await legislation.save()
          break
        case DocumentType.JUDGMENT:
          const judgment = new JudgmentModel(specificData)
          await judgment.save()
          break
        case DocumentType.FATWA:
          const fatwa = new FatwaModel(specificData)
          await fatwa.save()
          break
      }

      logger.info(`Saved document: ${document.title} (${document.type})`)
    } catch (error) {
      logger.error("Error saving to database:", error)
      throw error
    }
  }

  /**
   * Log final processing statistics
   */
  private logFinalStats(): void {
    const totalTime = Date.now() - this.startTime
    logger.info("Document parsing completed!")
    logger.info(`Total files: ${this.processingStats.total}`)
    logger.info(`Successful: ${this.processingStats.successful}`)
    logger.info(`Failed: ${this.processingStats.failed}`)
    logger.info(`Skipped: ${this.processingStats.skipped}`)
    logger.info(`Total processing time: ${totalTime}ms`)
  }
}

// CLI execution
async function main() {
  const args = process.argv.slice(2)

  if (args.length === 0) {
    console.log("Usage: npm run parse <directory_path>")
    console.log("Example: npm run parse ./documents")
    process.exit(1)
  }

  const directoryPath = args[0]

  try {
    const parser = new DocumentParser()
    await parser.parseDocuments(directoryPath)
    process.exit(0)
  } catch (error) {
    console.error("Parsing failed:", error)
    process.exit(1)
  }
}

// Run if called directly
if (require.main === module) {
  main()
}

export default DocumentParser
