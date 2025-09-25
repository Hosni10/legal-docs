import dotenv from "dotenv"
import path from "path"

// Load environment variables
dotenv.config({ path: path.join(__dirname, "../../.env") })

interface EnvConfig {
  // Server
  PORT: number
  NODE_ENV: string

  // Database
  MONGODB_URI: string
  DB_NAME: string

  // Logging
  LOG_LEVEL: string

  // API
  API_PREFIX: string
  MAX_FILE_SIZE: string
  PAGINATION_DEFAULT_LIMIT: number
  PAGINATION_MAX_LIMIT: number

  // Search
  SEARCH_MIN_SCORE: number
}

const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key]
  if (!value && !defaultValue) {
    throw new Error(`Environment variable ${key} is required`)
  }
  return value || defaultValue!
}

const getEnvNumber = (key: string, defaultValue?: number): number => {
  const value = process.env[key]
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is required`)
  }
  return value ? Number.parseInt(value, 10) : defaultValue!
}

const getEnvFloat = (key: string, defaultValue?: number): number => {
  const value = process.env[key]
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is required`)
  }
  return value ? Number.parseFloat(value) : defaultValue!
}

export const envConfig: EnvConfig = {
  // Server
  PORT: getEnvNumber("PORT", 3000),
  NODE_ENV: getEnvVar("NODE_ENV", "development"),

  // Database
  MONGODB_URI: getEnvVar("MONGODB_URI", "mongodb://localhost:27017/legal-docs"),
  DB_NAME: getEnvVar("DB_NAME", "legal_docs"),

  // Logging
  LOG_LEVEL: getEnvVar("LOG_LEVEL", "info"),

  // API
  API_PREFIX: getEnvVar("API_PREFIX", "/api/v1"),
  MAX_FILE_SIZE: getEnvVar("MAX_FILE_SIZE", "50MB"),
  PAGINATION_DEFAULT_LIMIT: getEnvNumber("PAGINATION_DEFAULT_LIMIT", 20),
  PAGINATION_MAX_LIMIT: getEnvNumber("PAGINATION_MAX_LIMIT", 100),

  // Search
  SEARCH_MIN_SCORE: getEnvFloat("SEARCH_MIN_SCORE", 0.1),
}

export default envConfig
