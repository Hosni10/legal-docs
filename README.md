# Legal Documents Backend API

A Node.js + TypeScript backend system for parsing, storing, and searching Arabic legal documents (Legislation, Judgments, and Fatwas) from DOCX files.

## Features

- **Document Parsing**: Extract structured data from DOCX files using Mammoth.js
- **Multi-type Support**: Handle Legislation, Judgments, and Fatwas with type-specific schemas
- **Full-text Search**: MongoDB text search with relevance scoring
- **RESTful API**: Clean API endpoints for document retrieval and search
- **Scalable Architecture**: Modular structure designed for hundreds of thousands of documents
- **Type Safety**: Full TypeScript implementation with strict typing

## Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Document Parsing**: Mammoth.js for DOCX extraction
- **Validation**: Joi for request validation
- **Logging**: Winston for structured logging

## Project Structure

\`\`\`
src/
├── config/           # Configuration files
│   ├── env.config.ts    # Environment variables
│   ├── db.config.ts     # Database connection
│   └── route.config.ts  # Route configuration
├── models/           # Database models
│   ├── document.model.ts    # Base document model
│   ├── legislation.model.ts # Legislation-specific model
│   ├── judgment.model.ts    # Judgment-specific model
│   └── fatwa.model.ts       # Fatwa-specific model
├── modules/          # Feature modules
│   ├── document/        # Document management
│   │   ├── document.controller.ts
│   │   ├── document.service.ts
│   │   ├── document.route.ts
│   │   └── document.validation.ts
│   └── search/          # Search functionality
│       ├── search.controller.ts
│       ├── search.service.ts
│       ├── search.route.ts
│       └── search.validation.ts
├── utils/            # Utility functions
│   ├── logger.ts        # Logging utility
│   ├── response.ts      # API response utility
│   ├── validation.ts    # Common validations
│   └── parser-helpers.ts # Document parsing helpers
└── server.ts         # Main server file

parseDocument.ts      # Document parsing script (outside src)
\`\`\`

## Installation

1. **Clone the repository**
   \`\`\`bash
   git clone <repository-url>
   cd legal-docs-backend
   \`\`\`

2. **Install dependencies**
   \`\`\`bash
   npm install
   \`\`\`

3. **Set up environment variables**
   \`\`\`bash
   cp .env.example .env
   # Edit .env with your configuration
   \`\`\`

4. **Start MongoDB**
   \`\`\`bash
   # Using Docker
   docker run -d -p 27017:27017 --name mongodb mongo:latest
   
   # Or use your local MongoDB installation
   \`\`\`

## Usage

### Development

\`\`\`bash
# Start development server with hot reload
npm run dev

# Build TypeScript
npm run build

# Start production server
npm start
\`\`\`

### Document Parsing

\`\`\`bash
# Parse DOCX files from a directory
npm run parse ./path/to/docx/files

# Example
npm run parse ./documents
\`\`\`

### API Endpoints

#### Documents

- `GET /api/v1/documents` - List all documents with filtering and pagination
- `GET /api/v1/documents/:id` - Get document by ID with type-specific details
- `GET /api/v1/documents/type/:type` - Get documents by type (legislation/judgment/fatwa)
- `GET /api/v1/documents/stats` - Get document statistics

#### Search

- `GET /api/v1/search?q=query` - Basic text search
- `GET /api/v1/search/advanced` - Advanced search with multiple criteria
- `GET /api/v1/search/suggestions?q=query` - Get search suggestions
- `GET /api/v1/search/similar/:id` - Get similar documents

### Example API Calls

\`\`\`bash
# Search for documents
curl "http://localhost:3000/api/v1/search?q=قانون&type=legislation&page=1&limit=10"

# Get document by ID
curl "http://localhost:3000/api/v1/documents/507f1f77bcf86cd799439011"

# Get legislation documents
curl "http://localhost:3000/api/v1/documents/type/legislation?page=1&limit=20"

# Advanced search
curl "http://localhost:3000/api/v1/search/advanced?q=محكمة&type=judgment&dateFrom=2020-01-01&dateTo=2023-12-31"
\`\`\`

## Database Schema

### Core Document Model
- Basic metadata (title, type, content, status)
- File information (originalFileName, fileSize)
- Search optimization (searchableText, text indexes)
- Processing metadata (extraction method, confidence)

### Type-Specific Models

**Legislation**
- Law number, year, issuing authority
- Articles with amendments
- Related laws and status

**Judgment**
- Case number, court information
- Parties, judges, legal principles
- Facts, reasoning, ruling

**Fatwa**
- Fatwa number, issuing authority
- Scholar information, question/answer
- Evidence, methodology, related fatwas

## Document Parsing

The parsing system uses Mammoth.js to extract text from DOCX files and applies rule-based extraction for structured data:

1. **Text Extraction**: Raw text extraction using Mammoth
2. **Type Detection**: Automatic document type classification
3. **Field Extraction**: Pattern-based extraction of structured fields
4. **Data Validation**: Quality checks and confidence scoring
5. **Database Storage**: Idempotent storage with duplicate detection

## Search Features

- **Full-text Search**: MongoDB text indexes with relevance scoring
- **Type Filtering**: Search within specific document types
- **Date Range**: Filter by publication/issue dates
- **Tag-based**: Search by document tags
- **Similarity**: Find similar documents based on content and tags
- **Suggestions**: Auto-complete search suggestions

## Performance Considerations

- **Indexes**: Optimized database indexes for search and filtering
- **Pagination**: All list endpoints support pagination
- **Text Search**: MongoDB text indexes for fast full-text search
- **Caching**: Response caching for frequently accessed data
- **Batch Processing**: Efficient bulk document processing

## Error Handling

- **Validation**: Joi-based request validation
- **Global Handler**: Centralized error handling middleware
- **Logging**: Structured error logging with Winston
- **API Responses**: Consistent error response format

## Limitations

- **Language**: Currently optimized for Arabic text
- **File Format**: Only DOCX files supported (no OCR)
- **Parsing Accuracy**: Rule-based extraction may miss complex layouts
- **Search**: Basic text search (no semantic search)

## Future Improvements

- **OCR Support**: Add support for scanned documents
- **Semantic Search**: Implement vector-based semantic search
- **ML Enhancement**: Use machine learning for better field extraction
- **Real-time Updates**: WebSocket support for real-time document updates
- **Advanced Analytics**: Document analytics and insights
- **Multi-language**: Support for other languages

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details
