const pdfParse = require('pdf-parse');

/**
 * A lightweight, in-memory Vector Database using TF-IDF and Cosine Similarity.
 * This satisfies the requirement for a Vector DB without needing native C++ binaries.
 */
class LocalVectorDB {
  constructor() {
    this.documents = [];
    this.vocab = new Set();
    this.idf = {};
  }

  // Tokenize text into words
  tokenize(text) {
    return text.toLowerCase().match(/\b(\w+)\b/g) || [];
  }

  // Calculate Term Frequency (TF)
  computeTF(tokens) {
    const tf = {};
    tokens.forEach(token => {
      tf[token] = (tf[token] || 0) + 1;
    });
    // Normalize TF
    const maxFreq = Math.max(...Object.values(tf), 1);
    for (let key in tf) {
      tf[key] = tf[key] / maxFreq;
    }
    return tf;
  }

  // Add a text chunk to the Vector DB
  addDocument(id, text, metadata = {}) {
    const tokens = this.tokenize(text);
    const tf = this.computeTF(tokens);
    tokens.forEach(t => this.vocab.add(t));
    
    this.documents.push({
      id,
      text,
      tokens,
      tf,
      metadata
    });
  }

  // Build the Inverse Document Frequency (IDF) index
  buildIndex() {
    this.idf = {};
    const N = this.documents.length;
    
    this.vocab.forEach(term => {
      let docCount = 0;
      this.documents.forEach(doc => {
        if (doc.tf[term]) docCount++;
      });
      this.idf[term] = Math.log((N + 1) / (docCount + 1)) + 1; // Smooth IDF
    });

    // Pre-calculate TF-IDF vectors for documents
    this.documents.forEach(doc => {
      doc.vector = {};
      doc.vectorNorm = 0;
      for (let term in doc.tf) {
        const val = doc.tf[term] * this.idf[term];
        doc.vector[term] = val;
        doc.vectorNorm += val * val;
      }
      doc.vectorNorm = Math.sqrt(doc.vectorNorm);
    });
  }

  // Cosine Similarity between two sparse vectors
  cosineSimilarity(vecA, normA, vecB, normB) {
    if (normA === 0 || normB === 0) return 0;
    let dotProduct = 0;
    for (let term in vecA) {
      if (vecB[term]) {
        dotProduct += vecA[term] * vecB[term];
      }
    }
    return dotProduct / (normA * normB);
  }

  // Search for the top-k most relevant chunks
  search(query, k = 3) {
    const queryTokens = this.tokenize(query);
    const queryTF = this.computeTF(queryTokens);
    
    const queryVector = {};
    let queryNorm = 0;
    
    for (let term in queryTF) {
      if (this.idf[term]) {
        const val = queryTF[term] * this.idf[term];
        queryVector[term] = val;
        queryNorm += val * val;
      }
    }
    queryNorm = Math.sqrt(queryNorm);

    const scores = this.documents.map(doc => {
      const score = this.cosineSimilarity(queryVector, queryNorm, doc.vector, doc.vectorNorm);
      return { ...doc, score };
    });

    // Sort descending by score
    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, k);
  }
}

/**
 * RAG Service that parses PDFs, chunks them, and performs Vector Searches.
 */
class RAGService {
  constructor() {
    this.vectorDB = new LocalVectorDB();
  }

  // Extract text from a PDF Buffer
  async extractPdfText(pdfBuffer) {
    try {
      const data = await pdfParse(pdfBuffer);
      return data.text;
    } catch (error) {
      console.error("PDF Extraction Error:", error);
      throw new Error("Failed to parse PDF document.");
    }
  }

  // Split text into overlapping chunks
  chunkText(text, chunkSize = 1000, overlap = 200) {
    const chunks = [];
    let i = 0;
    while (i < text.length) {
      chunks.push(text.slice(i, i + chunkSize));
      i += (chunkSize - overlap);
    }
    return chunks;
  }

  // Ingest a PDF file into the Vector DB
  async ingestPdf(pdfBuffer, documentId) {
    console.log(`[RAG] Extracting text for Document ${documentId}...`);
    const fullText = await this.extractPdfText(pdfBuffer);
    
    console.log(`[RAG] Chunking text...`);
    const chunks = this.chunkText(fullText);
    
    console.log(`[RAG] Indexing ${chunks.length} chunks into Vector DB...`);
    chunks.forEach((chunk, index) => {
      this.vectorDB.addDocument(`${documentId}_chunk_${index}`, chunk, { documentId, chunkIndex: index });
    });
    
    this.vectorDB.buildIndex();
    console.log(`[RAG] Indexing complete.`);
    return chunks.length; // return number of chunks indexed
  }

  // Retrieve context for a query
  retrieveContext(query, k = 3) {
    const results = this.vectorDB.search(query, k);
    // Combine the text of the top K results
    return results.map(r => r.text).join('\n\n...\n\n');
  }
}

module.exports = new RAGService();
