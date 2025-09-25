/**
 * Helper utilities for document parsing
 */

export class ParserHelpers {
  /**
   * Clean and normalize Arabic text
   */
  static cleanArabicText(text: string): string {
    return text
      .replace(/\s+/g, " ") // Multiple spaces to single space
      .replace(/[\u200B-\u200D\uFEFF]/g, "") // Remove zero-width characters
      .replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s\d.,:;!?\-$$$$]/g, "") // Keep only Arabic, numbers, and basic punctuation
      .trim()
  }

  /**
   * Extract dates in various Arabic formats
   */
  static extractArabicDate(text: string): Date | null {
    const patterns = [
      // Gregorian dates
      /(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,
      /(\d{4})-(\d{2})-(\d{2})/,
      /بتاريخ\s+(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/,

      // Arabic month names
      /(\d{1,2})\s+(يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)\s+(\d{4})/,

      // Hijri dates (approximate conversion)
      /(\d{1,2})\s+(محرم|صفر|ربيع الأول|ربيع الثاني|جمادى الأولى|جمادى الثانية|رجب|شعبان|رمضان|شوال|ذو القعدة|ذو الحجة)\s+(\d{4})/,
    ]

    const arabicMonths = {
      يناير: 0,
      فبراير: 1,
      مارس: 2,
      أبريل: 3,
      مايو: 4,
      يونيو: 5,
      يوليو: 6,
      أغسطس: 7,
      سبتمبر: 8,
      أكتوبر: 9,
      نوفمبر: 10,
      ديسمبر: 11,
    }

    for (const pattern of patterns) {
      const match = text.match(pattern)
      if (match) {
        if (pattern.source.includes("يناير|فبراير")) {
          // Arabic month names
          const day = Number.parseInt(match[1])
          const month = arabicMonths[match[2] as keyof typeof arabicMonths]
          const year = Number.parseInt(match[3])
          return new Date(year, month, day)
        } else if (pattern.source.includes("-")) {
          // ISO format
          return new Date(Number.parseInt(match[1]), Number.parseInt(match[2]) - 1, Number.parseInt(match[3]))
        } else {
          // DD/MM/YYYY format
          return new Date(Number.parseInt(match[3]), Number.parseInt(match[2]) - 1, Number.parseInt(match[1]))
        }
      }
    }

    return null
  }

  /**
   * Extract numbers from Arabic text
   */
  static extractNumbers(text: string): string[] {
    const arabicNumbers = text.match(/[\u0660-\u0669]+/g) || []
    const westernNumbers = text.match(/\d+/g) || []

    // Convert Arabic-Indic digits to Western digits
    const convertedArabicNumbers = arabicNumbers.map((num) =>
      num.replace(/[\u0660-\u0669]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1584)),
    )

    return [...convertedArabicNumbers, ...westernNumbers]
  }

  /**
   * Split text into sentences for Arabic
   */
  static splitIntoSentences(text: string): string[] {
    return text
      .split(/[.!?؟।]/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0)
  }

  /**
   * Extract keywords from Arabic text
   */
  static extractKeywords(text: string, minLength = 3): string[] {
    const words = text
      .split(/\s+/)
      .map((word) => word.replace(/[^\u0600-\u06FF]/g, "").trim())
      .filter((word) => word.length >= minLength)

    // Remove common Arabic stop words
    const stopWords = new Set([
      "في",
      "من",
      "إلى",
      "على",
      "عن",
      "مع",
      "هذا",
      "هذه",
      "ذلك",
      "تلك",
      "التي",
      "الذي",
      "التي",
      "اللذان",
      "اللتان",
      "الذين",
      "اللواتي",
      "كان",
      "كانت",
      "يكون",
      "تكون",
      "أن",
      "إن",
      "لكن",
      "لكن",
      "غير",
      "سوف",
      "قد",
      "لقد",
      "بعد",
      "قبل",
      "أثناء",
      "خلال",
      "حول",
      "نحو",
    ])

    return words.filter((word) => !stopWords.has(word))
  }

  /**
   * Calculate text similarity (simple Jaccard similarity)
   */
  static calculateSimilarity(text1: string, text2: string): number {
    const words1 = new Set(this.extractKeywords(text1))
    const words2 = new Set(this.extractKeywords(text2))

    const intersection = new Set([...words1].filter((x) => words2.has(x)))
    const union = new Set([...words1, ...words2])

    return union.size === 0 ? 0 : intersection.size / union.size
  }

  /**
   * Validate Arabic text quality
   */
  static validateTextQuality(text: string): { isValid: boolean; issues: string[] } {
    const issues: string[] = []

    if (text.length < 100) {
      issues.push("Text too short")
    }

    const arabicCharCount = (text.match(/[\u0600-\u06FF]/g) || []).length
    const totalCharCount = text.replace(/\s/g, "").length

    if (arabicCharCount / totalCharCount < 0.5) {
      issues.push("Low Arabic character ratio")
    }

    if (text.includes("�")) {
      issues.push("Contains replacement characters (encoding issues)")
    }

    return {
      isValid: issues.length === 0,
      issues,
    }
  }
}
