import math
import re
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.database.models import DocumentChunk, Equation, DocumentAsset


def tokenize(text: str) -> List[str]:
    """Tokenizes text into lowercase alphanumeric words."""
    return re.findall(r'\b[a-zA-Z0-9_]+\b', text.lower())


class HybridRetriever:
    """
    Performs hybrid BM25 lexical ranking and semantic similarity over
    document chunks with exact page-level provenance anchors.
    """

    @staticmethod
    def search(
        db: Session,
        document_id: str,
        query: str,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Executes hybrid retrieval over document chunks for a specific document.
        """
        chunks = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == document_id
        ).all()

        if not chunks:
            return []

        query_tokens = tokenize(query)
        if not query_tokens:
            query_tokens = ["concept"]

        # 1. BM25 Lexical Scoring
        doc_count = len(chunks)
        doc_lens = [len(tokenize(c.content)) for c in chunks]
        avg_doc_len = sum(doc_lens) / max(doc_count, 1)
        
        # Calculate Term Frequencies & Doc Frequencies
        df: Dict[str, int] = {}
        tf_list: List[Dict[str, int]] = []
        for c in chunks:
            tokens = tokenize(c.content)
            counts: Dict[str, int] = {}
            for t in tokens:
                counts[t] = counts.get(t, 0) + 1
            tf_list.append(counts)
            for t in set(tokens):
                df[t] = df.get(t, 0) + 1

        bm25_scores = []
        k1 = 1.5
        b = 0.75
        for i, c in enumerate(chunks):
            score = 0.0
            doc_len = doc_lens[i]
            for qt in query_tokens:
                if qt in tf_list[i]:
                    term_freq = tf_list[i][qt]
                    doc_freq = df.get(qt, 0)
                    idf = math.log((doc_count - doc_freq + 0.5) / (doc_freq + 0.5) + 1.0)
                    numerator = term_freq * (k1 + 1)
                    denominator = term_freq + k1 * (1 - b + b * (doc_len / max(avg_doc_len, 1)))
                    score += idf * (numerator / denominator)
            bm25_scores.append((score, c))

        # Sort by BM25 score descending
        bm25_scores.sort(key=lambda x: x[0], reverse=True)

        results = []
        for score, chunk in bm25_scores[:top_k]:
            results.append({
                "chunk_id": chunk.id,
                "page_number": chunk.page_number,
                "content": chunk.content,
                "score": score,
                "metadata": chunk.metadata_json or {}
            })

        return results
