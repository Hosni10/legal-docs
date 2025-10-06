import mammoth from "mammoth"
import fs from "fs/promises"
import path from "path"
import { DocumentModel, LegislationModel, JudgmentModel, FatwaModel, DocumentType, DocumentStatus } from "./src/models"
import DatabaseConfig from "./src/config/db.config"
import logger from "./src/utils/logger"

// Parser interfaces
interface ParsedDocument {
  title: string
  content: string
  type: DocumentType
  metadata: {
    extractedAt: Date
    extractionMethod: string
    confidence: number
    processingTime: number
  }
}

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

      // Extract text from DOCX
      const extractedText = await this.extractTextFromDocx(filePath)

      // Determine document type
      const documentType = this.determineDocumentType(extractedText, fileName)

      // Parse document based on type
      const parsingResult = await this.parseByType(extractedText, documentType, fileName)

      if (parsingResult.success) {
        // Save to database (will override if exists)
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
    const fileNameLower = fileName.toLowerCase()

    // Check filename first for explicit indicators
    if (fileNameLower.includes("فتوى") || fileNameLower.includes("fatwa")) {
      return DocumentType.FATWA
    }
    if (
      fileNameLower.includes("حكم") ||
      fileNameLower.includes("judgment") ||
      fileNameLower.includes("طعن") ||
      fileNameLower.includes("قضية")
    ) {
      return DocumentType.JUDGMENT
    }
    if (fileNameLower.includes("قانون") || fileNameLower.includes("law") || fileNameLower.includes("مرسوم")) {
      return DocumentType.LEGISLATION
    }

    // Check content with improved logic
    const fatwaScore = this.calculateFatwaScore(content)
    const judgmentScore = this.calculateJudgmentScore(content)
    const legislationScore = this.calculateLegislationScore(content)


    // Return type with highest score
    if (fatwaScore > judgmentScore && fatwaScore > legislationScore) {
      return DocumentType.FATWA
    }
    if (judgmentScore > legislationScore) {
      return DocumentType.JUDGMENT
    }

    return DocumentType.LEGISLATION
  }

  /**
   * Calculate fatwa detection score
   */
  private calculateFatwaScore(content: string): number {
    let score = 0
    const fatwaKeywords = [
      { keyword: "فتوى", weight: 10 },
      { keyword: "دار الإفتاء", weight: 15 },
      { keyword: "المفتي", weight: 10 },
      { keyword: "السؤال", weight: 5 },
      { keyword: "الجواب", weight: 5 },
      { keyword: "الإفتاء", weight: 8 },
      { keyword: "فضيلة", weight: 3 },
      { keyword: "الشيخ", weight: 2 },
      { keyword: "الحكم الشرعي", weight: 7 },
      { keyword: "الدليل", weight: 3 },
    ]

    for (const { keyword, weight } of fatwaKeywords) {
      if (content.includes(keyword)) {
        score += weight
      }
    }

    return score
  }

  /**
   * Calculate judgment detection score
   */
  private calculateJudgmentScore(content: string): number {
    let score = 0
    const judgmentKeywords = [
      { keyword: "محكمة النقض", weight: 15 },
      { keyword: "محكمة", weight: 8 },
      { keyword: "الطعن رقم", weight: 12 },
      { keyword: "طعن", weight: 5 },
      { keyword: "القضية", weight: 5 },
      { keyword: "الطاعن", weight: 7 },
      { keyword: "المطعون ضده", weight: 7 },
      { keyword: "المستشار", weight: 5 },
      { keyword: "برئاسة", weight: 5 },
      { keyword: "الحكم", weight: 3 },
      { keyword: "الدائرة", weight: 4 },
      { keyword: "الجلسة", weight: 3 },
      { keyword: "الوقائع", weight: 5 },
      { keyword: "الحيثيات", weight: 5 },
    ]

    for (const { keyword, weight } of judgmentKeywords) {
      if (content.includes(keyword)) {
        score += weight
      }
    }

    return score
  }

  /**
   * Calculate legislation detection score
   */
  private calculateLegislationScore(content: string): number {
    let score = 0
    const legislationKeywords = [
      { keyword: "قانون رقم", weight: 15 },
      { keyword: "قانون", weight: 5 },
      { keyword: "مرسوم", weight: 10 },
      { keyword: "جمهورية مصر العربية", weight: 12 },
      { keyword: "رئيس الجمهورية", weight: 10 },
      { keyword: "مجلس النواب", weight: 10 },
      { keyword: "الجريدة الرسمية", weight: 10 },
      { keyword: "يعمل به", weight: 8 },
      { keyword: "ينشر", weight: 5 },
      { keyword: "المادة", weight: 3 },
      { keyword: "الباب", weight: 3 },
      { keyword: "ديباجة", weight: 7 },
      { keyword: "باسم الشعب", weight: 8 },
    ]

    for (const { keyword, weight } of legislationKeywords) {
      if (content.includes(keyword)) {
        score += weight
      }
    }

    return score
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
      const titleMatch =
        content.match(/جمهورية مصر العربية\s*-\s*([^\n]+)/i) ||
        content.match(/^([^\n]+قانون[^\n]+)/im) ||
        content.match(/^([^\n]{10,100})/m)
      const title = titleMatch ? titleMatch[1].trim() : fileName.replace(".docx", "")

      const lawNumberPatterns = [
        /قانون\s+رقم\s+(\d+)\s+لسنة\s+(\d{4})/,
        /رقم\s+(\d+)\s+لسنة\s+(\d{4})/,
        /القانون\s+رقم\s+(\d+)\s+لسنة\s+(\d{4})/,
      ]

      let lawNumber = ""
      let year = new Date().getFullYear()

      for (const pattern of lawNumberPatterns) {
        const match = content.match(pattern)
        if (match) {
          lawNumber = match[1]
          year = Number.parseInt(match[2])
          break
        }
      }

      if (!lawNumber) {
        warnings.push("Could not extract law number")
        lawNumber = "غير محدد"
      }

      const issuingAuthority = this.extractIssuingAuthority(content)

      const issuedDate = this.extractIssuedDate(content) || new Date()
      const publishedDate = this.extractPublishedDate(content)
      const effectiveDate = this.extractEffectiveDate(content)

      if (!this.extractIssuedDate(content)) {
        warnings.push("Could not extract issued date, using current date")
      }

      const subjectMatch = content.match(/بشأن\s+([^\n.]+)/i)
      const subject = subjectMatch ? subjectMatch[1].trim() : title

      const preambleMatch = content.match(/ديباجة\s+(.*?)(?=\n\s*مواد|المادة\s+\d+|$)/is)
      const preamble = preambleMatch ? preambleMatch[1].trim() : undefined

      const articles = this.extractArticlesWithNumber(content)

      if (articles.length === 0) {
        warnings.push("No articles found in document")
      }

      const specificData = {
        // model expects these exact names
        lawNumber,
        issuanceDate: issuedDate,
        publicationDate: publishedDate ?? issuedDate,
        effectiveDate: effectiveDate ?? publishedDate ?? issuedDate,
        issuingAuthority,
        subject,
        preamble: preamble ?? "",
        // transform to expected shape
        articles: articles.map(a => ({ articleNumber: a.number, content: a.content })),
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
      const titleMatch =
        content.match(/جمهورية مصر العربية\s*-\s*([^\n]+)/i) ||
        content.match(/^([^\n]+محكمة[^\n]+)/im) ||
        content.match(/^([^\n]{10,100})/m)
      const title = titleMatch ? titleMatch[1].trim() : fileName.replace(".docx", "")

      const caseNumberPatterns = [
        /الطعن\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/,
        /القضية\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/,
        /رقم\s+(\d+)\s+لسنة\s+(\d+)\s+ق/,
      ]

      let caseNumber = ""
      let year = new Date().getFullYear()

      for (const pattern of caseNumberPatterns) {
        const match = content.match(pattern)
        if (match) {
          caseNumber = match[1]
          year = Number.parseInt(match[2])
          break
        }
      }

      if (!caseNumber) {
        warnings.push("Could not extract case number")
        caseNumber = "غير محدد"
      }

      const courtInfo = this.extractCourtInfoAsObject(content)

      const judgmentDate = this.extractJudgmentDateImproved(content) || new Date()

      if (!this.extractJudgmentDateImproved(content)) {
        warnings.push("Could not extract judgment date, using current date")
      }

      const sessionDate = this.extractSessionDate(content)

      const parties = this.extractPartiesAsObject(content)

      const caseType = this.extractCaseType(content)

      const subject = this.extractSubject(content) || title

      const facts = this.extractFactsImproved(content) || "لم يتم استخراج الوقائع من المستند"
      const reasoning = this.extractReasoningImproved(content) || "لم يتم استخراج التسبيب من المستند"
      const ruling = this.extractRulingImproved(content) || "لم يتم استخراج الحكم من المستند"

      const judges = this.extractJudges(content)

      const specificData = {
        court: courtInfo.name,
        courtType: this.mapCaseTypeToCourtType(caseType),
        caseNumber,
        sessionDate: sessionDate ?? judgmentDate ?? new Date(),
        technicalOffice: {},
        referenceNumber: undefined,
        courtComposition: judges.length ? `برئاسة ${judges[0].name}` + (judges.length > 1 ? ` وعضوية ${judges.slice(1).map(j => j.name).join("، ")}` : "") : "",
        legalPrinciples: [],
        facts,
        reasoning,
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
      const titleMatch =
        content.match(/جمهورية مصر العربية\s*-\s*([^\n]+)/i) ||
        content.match(/^([^\n]+فتوى[^\n]+)/im) ||
        content.match(/^([^\n]{10,100})/m)
      const title = titleMatch ? titleMatch[1].trim() : fileName.replace(".docx", "")

      const fatwaNumberPatterns = [
        /الفتوى\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/,
        /فتوى\s+رقم\s+(\d+)\s+لسنة\s+(\d+)/,
        /رقم\s+(\d+)\s+لسنة\s+(\d+)/,
      ]

      let fatwaNumber = ""
      let year = new Date().getFullYear()

      for (const pattern of fatwaNumberPatterns) {
        const match = content.match(pattern)
        if (match) {
          fatwaNumber = match[1]
          year = Number.parseInt(match[2])
          break
        }
      }

      if (!fatwaNumber) {
        warnings.push("Could not extract fatwa number")
        fatwaNumber = "غير محدد"
      }

      const issuingAuthority = this.extractFatwaIssuingAuthorityAsObject(content)

      const scholar = this.extractScholarInfoAsObject(content)

      const issuedDate = this.extractIssuedDate(content) || new Date()

      if (!this.extractIssuedDate(content)) {
        warnings.push("Could not extract issued date, using current date")
      }

      const requestDate = this.extractRequestDate(content)

      const subject = this.extractSubject(content) || title

      const question = this.extractQuestionImproved(content) || "لم يتم استخراج السؤال من المستند"
      const answer = this.extractAnswerImproved(content) || "لم يتم استخراج الجواب من المستند"

      const requestor = this.extractRequestorInfo(content)

      const specificData = {
        fatwaNumber: fatwaNumber || "غير محدد",
        fileNumber: undefined,
        issuanceDate: issuedDate,
        sessionDate: requestDate ?? issuedDate,
        requestingAuthority: {
          name: requestor.name ?? "غير محدد",
          title: undefined,
          ministry: undefined,
          department: undefined,
        },
        subject,
        facts: question,
        legalApplication: answer,
        opinion: answer,
        fatwaType: 'إدارية' as const,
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

  private extractArticlesWithNumber(content: string): Array<{ number: string; content: string }> {
    const articles: Array<{ number: string; content: string }> = []

    // Try multiple patterns for article extraction
    const patterns = [/المادة\s+(\d+)\s+(.*?)(?=المادة\s+\d+|$)/gs, /مادة\s+(\d+)\s+(.*?)(?=مادة\s+\d+|$)/gs]

    for (const pattern of patterns) {
      const matches = Array.from(content.matchAll(pattern))
      if (matches.length > 0) {
        for (const match of matches) {
          const articleNumber = match[1].trim()
          const articleContent = match[2].trim()

          if (articleContent && articleContent.length > 5) {
            articles.push({
              number: articleNumber,
              content: articleContent,
            })
          }
        }
        break
      }
    }

    return articles
  }

  private extractCourtInfoAsObject(content: string): { name: string; level: string; location?: string } {
    const courtPatterns = [
      { pattern: /محكمة النقض/i, name: "محكمة النقض", level: "supreme" },
      { pattern: /محكمة الاستئناف/i, name: "محكمة الاستئناف", level: "appeal" },
      { pattern: /المحكمة الدستورية/i, name: "المحكمة الدستورية العليا", level: "constitutional" },
      { pattern: /المحكمة الإدارية/i, name: "المحكمة الإدارية العليا", level: "administrative" },
      { pattern: /محكمة/i, name: "المحكمة", level: "first_instance" },
    ]

    for (const { pattern, name, level } of courtPatterns) {
      if (pattern.test(content)) {
        return { name, level }
      }
    }

    return { name: "غير محدد", level: "first_instance" }
  }

  private extractSessionDate(content: string): Date | null {
    const patterns = [
      /تاريخ الجلسة[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /تاريخ الجلسة[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
    ]

    for (const pattern of patterns) {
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

  private extractPartiesAsObject(content: string): {
    plaintiffs: Array<{ name: string; type: string; representative?: string }>
    defendants: Array<{ name: string; type: string; representative?: string }>
  } {
    const plaintiffs = []
    const defendants = []

    // Extract plaintiff
    const plaintiffMatch = content.match(/الطاعن[:\s]*([^\n،]+)/i)
    if (plaintiffMatch) {
      plaintiffs.push({
        name: plaintiffMatch[1].trim(),
        type: "individual",
      })
    }

    // Extract defendant
    const defendantMatch = content.match(/المطعون ضده[:\s]*([^\n،]+)/i)
    if (defendantMatch) {
      defendants.push({
        name: defendantMatch[1].trim(),
        type: "individual",
      })
    }

    // Default values if not found
    if (plaintiffs.length === 0) {
      plaintiffs.push({ name: "الطاعن", type: "individual" })
    }
    if (defendants.length === 0) {
      defendants.push({ name: "المطعون ضده", type: "individual" })
    }

    return { plaintiffs, defendants }
  }

  private extractJudges(content: string): Array<{ name: string; role: string }> {
    const judges = []

    // Extract president
    const presidentMatch = content.match(/برئاسة[:\s]+(?:السيد المستشار\/|المستشار\/|)\s*([^\n،]+)/i)
    if (presidentMatch) {
      judges.push({
        name: presidentMatch[1].trim(),
        role: "president",
      })
    }

    // Extract members
    const membersMatch = content.match(/وعضوية[:\s]+(?:السادة المستشارين\/|المستشارين\/|)\s*([^\n]+)/i)
    if (membersMatch) {
      const memberNames = membersMatch[1].split(/[،,]/)
      for (const name of memberNames) {
        const cleanName = name.trim().replace(/\s+نواب رئيس المحكمة.*$/i, "")
        if (cleanName) {
          judges.push({
            name: cleanName,
            role: "member",
          })
        }
      }
    }

    return judges
  }

  private extractFatwaIssuingAuthorityAsObject(content: string): { name: string; type: string; location?: string } {
    if (content.includes("دار الإفتاء")) {
      return {
        name: "دار الإفتاء المصرية",
        type: "dar_al_ifta",
        location: "مصر",
      }
    }
    if (content.includes("وزارة")) {
      const ministryMatch = content.match(/وزارة\s+([^\n،]+)/)
      return {
        name: ministryMatch ? `وزارة ${ministryMatch[1].trim()}` : "وزارة الأوقاف",
        type: "ministry",
      }
    }
    return {
      name: "غير محدد",
      type: "individual_scholar",
    }
  }

  private extractScholarInfoAsObject(content: string): { name: string; title: string; qualifications?: string[] } {
    const scholarPatterns = [/(?:فضيلة|الشيخ|الدكتور|المفتي)\s+([^،\n.]+)/, /(?:رئيس|مفتي)\s+([^،\n.]+)/]

    for (const pattern of scholarPatterns) {
      const match = content.match(pattern)
      if (match) {
        return {
          name: match[1].trim(),
          title: "مفتي",
        }
      }
    }

    return {
      name: "غير محدد",
      title: "مفتي",
    }
  }

  private extractRequestDate(content: string): Date | null {
    const patterns = [
      /تاريخ الطلب[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /تاريخ الطلب[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
    ]

    for (const pattern of patterns) {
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

  private extractRequestorInfo(content: string): { name?: string; type: string; location?: string } {
    // Look for requesting authority/entity
    const requestorPatterns = [/الجهة[:\s]+([^\n]+)/i, /السائل[:\s]+([^\n]+)/i, /المستفتي[:\s]+([^\n]+)/i]

    for (const pattern of requestorPatterns) {
      const match = content.match(pattern)
      if (match) {
        const name = match[1].trim()
        // Determine type based on name
        if (name.includes("وزارة") || name.includes("هيئة") || name.includes("مصلحة")) {
          return {
            name,
            type: "government",
          }
        }
        if (name.includes("شركة") || name.includes("مؤسسة")) {
          return {
            name,
            type: "organization",
          }
        }
        return {
          name,
          type: "individual",
        }
      }
    }

    // Default to anonymous if not found
    return {
      type: "anonymous",
    }
  }

  /**
   * Save parsed document to database
   */
  private async saveToDatabase(result: ParsingResult, filePath: string, processingStartTime: number): Promise<void> {
    try {
      const fileStats = await fs.stat(filePath)
      const processingTime = Date.now() - processingStartTime
      const fileName = path.basename(filePath)

      // Create base document data
      const documentData = {
        title: result.document.title,
        content: result.document.content,
        type: result.document.type,
        originalFileName: fileName,
        fileSize: fileStats.size,
        language: "arabic",
        status: DocumentStatus.PUBLISHED,
        metadata: {
          extractedAt: new Date(),
          extractionMethod: "mammoth",
          confidence: result.warnings.length === 0 ? 0.9 : 0.7,
          processingTime,
        },
        searchableText: `${result.document.title} ${result.document.content}`.toLowerCase(),
      }

      // Find and update or create new document
      const document = await DocumentModel.findOneAndUpdate({ originalFileName: fileName }, documentData, {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }) as any

      logger.info(`Saved/Updated base document: ${document.title} (${document.type})`)

      // Remove old type-specific data if exists
      await LegislationModel.deleteOne({ documentId: document._id })
      await JudgmentModel.deleteOne({ documentId: document._id })
      await FatwaModel.deleteOne({ documentId: document._id })

      // Save type-specific data
      const specificData = {
        ...result.specificData,
        documentId: document._id,
      }

      switch (result.document.type) {
        case DocumentType.LEGISLATION: {
          await this.ensureLegislationIndexes()
          const issued: Date = (specificData as any).issuanceDate
          const dayStart = new Date(issued)
          dayStart.setHours(0, 0, 0, 0)
          const dayEnd = new Date(issued)
          dayEnd.setHours(23, 59, 59, 999)
          await LegislationModel.findOneAndUpdate(
            { lawNumber: (specificData as any).lawNumber, issuanceDate: { $gte: dayStart, $lte: dayEnd } },
            specificData,
            { upsert: true, new: true, setDefaultsOnInsert: true }
          )
          logger.info(`Saved legislation data for: ${document.title}`)
          break
        }
        case DocumentType.JUDGMENT: {
          const judgment = new JudgmentModel(specificData)
          await judgment.save()
          logger.info(`Saved judgment data for: ${document.title}`)
          break
        }
        case DocumentType.FATWA: {
          const fatwa = new FatwaModel(specificData)
          await fatwa.save()
          logger.info(`Saved fatwa data for: ${document.title}`)
          break
        }
      }

      logger.info(`Successfully saved/updated document: ${document.title} (${document.type})`)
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

  /**
   * Extract issuing authority for legislation
   */
  private extractIssuingAuthority(content: string): string {
    const patterns = [/رئيس الجمهورية/i, /مجلس النواب/i, /مجلس الشعب/i, /رئيس مجلس الوزراء/i]

    for (const pattern of patterns) {
      if (pattern.test(content)) {
        return content.match(pattern)?.[0] || "رئيس الجمهورية"
      }
    }

    return "رئيس الجمهورية"
  }

  /**
   * Extract issued date from content
   */
  private extractIssuedDate(content: string): Date | null {
    const patterns = [
      /الصادر بتاريخ[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /الصادر بتاريخ[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /تاريخ[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /تاريخ[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /لسنة\s+(\d{4})/,
    ]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        if (pattern.source.includes("-")) {
          return new Date(Number.parseInt(match[1]), Number.parseInt(match[2]) - 1, Number.parseInt(match[3]))
        } else if (pattern.source.includes("/")) {
          return new Date(Number.parseInt(match[3]), Number.parseInt(match[2]) - 1, Number.parseInt(match[1]))
        } else if (pattern.source.includes("لسنة")) {
          return new Date(Number.parseInt(match[1]), 0, 1)
        }
      }
    }

    return null
  }

  /**
   * Extract published date from content
   */
  private extractPublishedDate(content: string): Date | null {
    const patterns = [
      /نشر بتاريخ[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /نشر بتاريخ[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /الجريدة الرسمية.*?(\d{4})-(\d{2})-(\d{2})/,
    ]

    for (const pattern of patterns) {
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

  /**
   * Extract effective date from content
   */
  private extractEffectiveDate(content: string): Date | null {
    const patterns = [
      /يعمل به.*?(\d{4})-(\d{2})-(\d{2})/,
      /يعمل به.*?(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /إعتبارا من[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /إعتبارا من[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
    ]

    for (const pattern of patterns) {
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

  /**
   * Extract judgment date with improved patterns
   */
  private extractJudgmentDateImproved(content: string): Date | null {
    const patterns = [
      /تاريخ الجلسة[:\s]*(\d{4})-(\d{2})-(\d{2})/,
      /تاريخ الجلسة[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /الجلسة.*?(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /بتاريخ[:\s]*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
    ]

    for (const pattern of patterns) {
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

  /**
   * Extract case type from content
   */
  private extractCaseType(content: string): string {
    const caseTypes = [
      { pattern: /مدني/i, type: "مدني" },
      { pattern: /جنائي/i, type: "جنائي" },
      { pattern: /تجاري/i, type: "تجاري" },
      { pattern: /إداري/i, type: "إداري" },
      { pattern: /أحوال شخصية/i, type: "أحوال شخصية" },
      { pattern: /عمالي/i, type: "عمالي" },
      { pattern: /دستوري/i, type: "دستوري" },
    ]

    for (const { pattern, type } of caseTypes) {
      if (pattern.test(content)) {
        return type
      }
    }

    return "مدني"
  }

  /**
   * Extract subject from content
   */
  private extractSubject(content: string): string | null {
    const patterns = [/بشأن[:\s]+([^\n.]+)/i, /موضوع[:\s]+([^\n.]+)/i, /الموضوع[:\s]+([^\n.]+)/i]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    return null
  }

  /**
   * Extract facts section with improved patterns
   */
  private extractFactsImproved(content: string): string {
    const patterns = [
      /الوقائع\s+(.*?)(?=\n\s*الحيثيات|المبادئ|الحكم|$)/is,
      /وقائع الدعوى\s+(.*?)(?=\n\s*الحيثيات|المبادئ|الحكم|$)/is,
      /حيث إن الوقائع\s+(.*?)(?=\n\s*الحيثيات|المبادئ|الحكم|$)/is,
    ]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    // If no specific section found, try to extract first few paragraphs
    const firstParagraphs = content.split("\n\n").slice(0, 3).join("\n\n")
    return firstParagraphs.substring(0, 500)
  }

  /**
   * Extract reasoning section with improved patterns
   */
  private extractReasoningImproved(content: string): string {
    const patterns = [
      /الحيثيات\s+(.*?)(?=\n\s*المنطوق|الحكم|لذلك|$)/is,
      /التسبيب\s+(.*?)(?=\n\s*المنطوق|الحكم|لذلك|$)/is,
      /وحيث\s+(.*?)(?=\n\s*المنطوق|الحكم|لذلك|$)/is,
    ]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    return ""
  }

  /**
   * Extract ruling section with improved patterns
   */
  private extractRulingImproved(content: string): string {
    const patterns = [
      /المنطوق\s+(.*?)$/is,
      /الحكم\s+(.*?)$/is,
      /لذلك\s+(.*?)$/is,
      /حكمت المحكمة\s+(.*?)$/is,
      /قررت المحكمة\s+(.*?)$/is,
    ]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    return ""
  }

  private mapCaseTypeToCourtType(caseType: string): 'مدني' | 'جنائي' | 'إداري' | 'دستوري' | 'عسكري' | 'أخرى' {
    switch (caseType) {
      case 'مدني':
        return 'مدني'
      case 'جنائي':
        return 'جنائي'
      case 'إداري':
        return 'إداري'
      case 'دستوري':
        return 'دستوري'
      default:
        return 'أخرى'
    }
  }

  private async ensureLegislationIndexes(): Promise<void> {
    try {
      // Drop legacy unique index if it exists
      const indexes = await LegislationModel.collection.indexes()
      const legacy = indexes.find((i: any) => i.name === 'lawNumber_1')
      if (legacy) {
        await LegislationModel.collection.dropIndex('lawNumber_1')
      }
      // Ensure latest indexes
      await LegislationModel.syncIndexes()
    } catch (e) {
      // Best-effort; continue even if dropping fails (e.g., not found)
    }
  }

  /**
   * Extract question section with improved patterns
   */
  private extractQuestionImproved(content: string): string {
    const patterns = [
      /السؤال\s+(.*?)(?=\n\s*الجواب|الرأي|الإفتاء|$)/is,
      /السائل\s+(.*?)(?=\n\s*الجواب|الرأي|الإفتاء|$)/is,
      /موضوع الفتوى\s+(.*?)(?=\n\s*الجواب|الرأي|الإفتاء|$)/is,
    ]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    return ""
  }

  /**
   * Extract answer section with improved patterns
   */
  private extractAnswerImproved(content: string): string {
    const patterns = [/الجواب\s+(.*?)$/is, /الرأي\s+(.*?)$/is, /الإفتاء\s+(.*?)$/is, /الفتوى\s+(.*?)$/is]

    for (const pattern of patterns) {
      const match = content.match(pattern)
      if (match) {
        return match[1].trim()
      }
    }

    return ""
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
