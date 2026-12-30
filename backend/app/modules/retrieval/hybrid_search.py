import math
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.database.models import DocumentChunk
from app.modules.retrieval.evidence import normalize_tokens, meaningful_terms, evidence_text


def tokenize(text: str) -> List[str]:
    """Tokenizes text into lowercase alphanumeric words."""
    return normalize_tokens(text)


class HybridRetriever:
    """
    Performs BM25 lexical ranking over document chunks with exact
    page-level provenance anchors.
    """

    @staticmethod
    def search(
        db: Session,
        document_id: str,
        query: str,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Executes lexical retrieval over eligible chunks for a specific document.
        """
        chunks = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == document_id
        ).all()

        candidates = [(chunk, evidence_text(chunk.content, chunk.metadata_json)) for chunk in chunks]
        candidates = [(chunk, content) for chunk, content in candidates if content]
        query_tokens = sorted(meaningful_terms(query))
        if not candidates or not query_tokens:
            return []

        # 1. BM25 Lexical Scoring
        doc_count = len(candidates)
        doc_lens = [len(tokenize(content)) for _, content in candidates]
        avg_doc_len = sum(doc_lens) / max(doc_count, 1)
        
        # Calculate Term Frequencies & Doc Frequencies
        df: Dict[str, int] = {}
        tf_list: List[Dict[str, int]] = []
        for _, content in candidates:
            tokens = tokenize(content)
            counts: Dict[str, int] = {}
            for t in tokens:
                counts[t] = counts.get(t, 0) + 1
            tf_list.append(counts)
            for t in set(tokens):
                df[t] = df.get(t, 0) + 1

        bm25_scores = []
        k1 = 1.5
        b = 0.75
        for i, (chunk, content) in enumerate(candidates):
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
            matched = len(set(query_tokens) & set(tf_list[i]))
            if score > 0 and matched > 0:
                bm25_scores.append((matched, score, chunk, content))

        # Prefer chunks covering more query terms, then BM25. Never cite a
        # zero-relevance chunk just to fill top_k.
        bm25_scores.sort(key=lambda x: (x[0], x[1]), reverse=True)
        if bm25_scores and len(query_tokens) <= 3:
            best_overlap = bm25_scores[0][0]
            bm25_scores = [item for item in bm25_scores if item[0] == best_overlap]

        results = []
        for matched, score, chunk, content in bm25_scores[:top_k]:
            results.append({
                "chunk_id": chunk.id,
                "page_number": chunk.page_number,
                "content": content,
                "score": score,
                "matched_query_terms": matched,
                "metadata": chunk.metadata_json or {}
            })

        return results
