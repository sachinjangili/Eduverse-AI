import io
import re
import json
import random
from typing import List, Dict, Any, Optional, Tuple
import httpx
from PIL import Image

from app.core.logging import logger


class FreeAITools:
    """
    Unified Free & Open-Source AI Toolkit for EDUVERSE AI:
    1. RapidOCR (ONNX neural OCR for scanned/handwritten PDFs & diagrams)
    2. Scikit-Learn TF-IDF Semantic Ranking & Keyphrase Extraction
    3. Rule-based + Statistical NLP Fact & Question Synthesizer
    4. Optional Local Ollama LLM Auto-Detection (100% free, local)
    """

    _ocr_engine = None
    _ocr_checked = False

    @classmethod
    def get_ocr_engine(cls):
        if not cls._ocr_checked:
            cls._ocr_checked = True
            try:
                from rapidocr_onnxruntime import RapidOCR
                cls._ocr_engine = RapidOCR()
                logger.info("RapidOCR neural OCR engine initialized successfully.")
            except Exception as e:
                logger.warning(f"RapidOCR unavailable: {e}")
                cls._ocr_engine = None
        return cls._ocr_engine

    @classmethod
    def extract_text_from_image(cls, image_bytes: bytes) -> Tuple[str, float]:
        """
        Runs free local neural OCR (RapidOCR) on a page preview or diagram image.
        Returns (extracted_text, average_confidence).
        """
        engine = cls.get_ocr_engine()
        if not engine:
            return "", 0.0
        try:
            import numpy as np
            img = np.array(Image.open(io.BytesIO(image_bytes)).convert("RGB"))
            result, _ = engine(img)
            if not result:
                return "", 0.0
            lines = []
            confs = []
            for item in result:
                # item format: [bbox, text, confidence]
                if len(item) >= 3 and item[1]:
                    txt = str(item[1]).strip()
                    if txt:
                        lines.append(txt)
                        try:
                            confs.append(float(item[2]))
                        except Exception:
                            confs.append(0.85)
            avg_conf = sum(confs) / len(confs) if confs else 0.0
            return "\n".join(lines), round(avg_conf, 3)
        except Exception as e:
            logger.debug(f"RapidOCR inference skipped: {e}")
            return "", 0.0

    @classmethod
    def detect_ollama_model(cls) -> Optional[str]:
        """Checks if free local Ollama server is running and returns first available model."""
        try:
            with httpx.Client(timeout=0.5) as client:
                resp = client.get("http://localhost:11434/api/tags")
                if resp.status_code == 200:
                    models = resp.json().get("models", [])
                    if models:
                        return models[0].get("name")
        except Exception:
            pass
        return None

    @classmethod
    def call_ollama(cls, prompt: str, json_mode: bool = False) -> Optional[str]:
        """Calls local free Ollama LLM if available."""
        model = cls.detect_ollama_model()
        if not model:
            return None
        try:
            payload: Dict[str, Any] = {
                "model": model,
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": 0.2}
            }
            if json_mode:
                payload["format"] = "json"
            with httpx.Client(timeout=25.0) as client:
                resp = client.post("http://localhost:11434/api/generate", json=payload)
                if resp.status_code == 200:
                    return resp.json().get("response")
        except Exception as e:
            logger.debug(f"Ollama call failed: {e}")
        return None

    @classmethod
    def extract_key_terms_tfidf(cls, texts: List[str], top_n: int = 20) -> List[str]:
        """Uses scikit-learn TF-IDF to extract the highest-value domain terms from the PDF."""
        clean_docs = [t.strip() for t in texts if t and len(t.strip()) > 30]
        if not clean_docs:
            return []
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
            vectorizer = TfidfVectorizer(
                stop_words="english",
                ngram_range=(1, 2),
                max_features=120,
                token_pattern=r"(?u)\b[A-Za-z][A-Za-z\-]{2,}\b"
            )
            tfidf_matrix = vectorizer.fit_transform(clean_docs)
            scores = tfidf_matrix.sum(axis=0).A1
            terms = vectorizer.get_feature_names_out()
            ranked = sorted(zip(terms, scores), key=lambda x: x[1], reverse=True)
            # Filter out overly generic words
            blacklist = {"page", "figure", "table", "chapter", "section", "example", "using", "used", "note", "notes", "document"}
            selected = []
            for term, _ in ranked:
                if term.lower() not in blacklist and not any(term.lower() in s.lower() for s in selected if len(term) < len(s)):
                    selected.append(term.title() if len(term.split()) == 1 and term.islower() else term)
                if len(selected) >= top_n:
                    break
            return selected
        except Exception as e:
            logger.debug(f"TF-IDF extraction fallback: {e}")
            return []

    @classmethod
    def extract_salient_facts(cls, page_texts: List[Tuple[int, str]], max_facts: int = 25) -> List[Dict[str, Any]]:
        """
        Uses NLP sentence segmentation + TF-IDF scoring + definitional pattern matching
        to extract the most informative factual sentences from the actual PDF.
        """
        facts: List[Dict[str, Any]] = []
        seen_sentences = set()

        def_patterns = [
            re.compile(r"^([A-Z][A-Za-z0-9\s\-\(\)]{2,45}?)\s+(?:is defined as|refers to|is a|are|means|represents|consists of|enables|ensures|provides|calculates|measures)\s+(.{20,220})\.?$", re.IGNORECASE),
            re.compile(r"^([A-Z][A-Za-z0-9\s\-]{2,35}):\s+(.{25,220})\.?$"),
        ]

        all_sentences: List[Tuple[int, str, float]] = []
        for page_num, text in page_texts:
            if not text:
                continue
            # Split into clean sentences
            normalized = re.sub(r"\s+", " ", text).strip()
            raw_sents = re.split(r"(?<=[.!?])\s+|\n+", normalized)
            for s in raw_sents:
                s = s.strip()
                if len(s) < 35 or len(s) > 280:
                    continue
                if s.lower().startswith(("http", "www.", "copyright", "page ", "table ", "fig.")):
                    continue
                norm_key = s.lower()[:60]
                if norm_key in seen_sentences:
                    continue
                seen_sentences.add(norm_key)

                # Score sentence informativeness
                score = 1.0
                if any(kw in s.lower() for kw in ["is a ", "are ", "refers to", "defined as", "because", "therefore", "means", "difference between", "consists of", "used for"]):
                    score += 2.0
                if re.search(r"\d+", s):
                    score += 0.5
                if ":" in s[:45]:
                    score += 1.5
                all_sentences.append((page_num, s, score))

        all_sentences.sort(key=lambda x: x[2], reverse=True)

        for page_num, s, score in all_sentences[:max_facts]:
            subject = None
            predicate = None
            for pat in def_patterns:
                m = pat.match(s)
                if m:
                    subject = m.group(1).strip()
                    predicate = m.group(2).strip().rstrip(".")
                    break
            facts.append({
                "page_number": page_num,
                "sentence": s,
                "subject": subject,
                "predicate": predicate,
                "score": score
            })
        return facts

    @classmethod
    def extract_qa_pairs(cls, page_texts: List[Tuple[int, str]], max_pairs: int = 25) -> List[Dict[str, Any]]:
        """
        Detects Question-and-Answer / Interview Prep PDFs (e.g., 'Q1. What is DBMS? Ans: ...',
        '1. Explain Normalization...', 'Question: ... Answer: ...') and extracts clean Q&A pairs.
        """
        qa_pairs: List[Dict[str, Any]] = []
        q_start_pat = re.compile(
            r'^(?:Q(?:uestion)?\s*\d*[\.\:\)\-]|\d{1,3}[\.\)])\s+(.{10,200})$',
            re.IGNORECASE
        )
        ans_prefix_pat = re.compile(r'^(?:Ans(?:wer)?|A)\s*[\:\.\-]\s*', re.IGNORECASE)

        for page_num, text in page_texts:
            if not text or cls.is_skippable_page(text):
                continue
            lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
            i = 0
            while i < len(lines):
                ln = lines[i]
                m = q_start_pat.match(ln)
                is_q = bool(m) or (ln.endswith("?") and 15 <= len(ln) <= 180)
                if is_q:
                    q_text = m.group(1).strip() if m else ln
                    # Skip if it looks like a table-of-contents line
                    if re.search(r'\.{2,}\s*\d+$', q_text):
                        i += 1
                        continue
                    ans_lines = []
                    j = i + 1
                    while j < len(lines) and len(ans_lines) < 5:
                        next_ln = lines[j]
                        if q_start_pat.match(next_ln) or (next_ln.endswith("?") and len(next_ln) > 15):
                            break
                        cleaned_ans = ans_prefix_pat.sub("", next_ln).strip()
                        if cleaned_ans:
                            ans_lines.append(cleaned_ans)
                        j += 1
                    full_ans = " ".join(ans_lines).strip()
                    if len(full_ans) >= 20:
                        # Create a crisp 1-sentence short_answer for MCQ options
                        first_sent = re.split(r'(?<=[.!?])\s+', full_ans)[0].strip()
                        short_ans = first_sent[:160] + ("..." if len(first_sent) > 160 else "")
                        qa_pairs.append({
                            "page_number": page_num,
                            "question": q_text,
                            "answer": full_ans,
                            "short_answer": short_ans
                        })
                        if len(qa_pairs) >= max_pairs:
                            return qa_pairs
                    i = j
                else:
                    i += 1
        return qa_pairs

    @classmethod
    def generate_grounded_questions_nlp(
        cls,
        page_texts: List[Tuple[int, str]],
        key_terms: List[str],
        target_count: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Synthesizes diverse, non-repetitive, document-grounded questions directly from
        extracted PDF Q&A pairs, facts, definitions, and TF-IDF key terms.
        """
        # Filter out non-content cover/index pages
        content_pages = [(p, t) for p, t in page_texts if not cls.is_skippable_page(t)]
        if not content_pages:
            content_pages = page_texts

        generated: List[Dict[str, Any]] = []
        used_prompts = set()

        # Priority 0: If the PDF is a Q&A / Interview Guide, turn its actual important Q&As into MCQs!
        qa_pairs = cls.extract_qa_pairs(content_pages, max_pairs=25)
        if len(qa_pairs) >= 2:
            for idx, qa in enumerate(qa_pairs):
                if len(generated) >= target_count:
                    break
                q_text = qa["question"]
                correct_opt = qa["short_answer"]
                other_answers = [
                    other["short_answer"] for o_idx, other in enumerate(qa_pairs)
                    if o_idx != idx and other["short_answer"] != correct_opt and len(other["short_answer"]) > 15
                ]
                random.shuffle(other_answers)
                if len(other_answers) >= 3:
                    prompt = f"{q_text} (Page {qa['page_number']})"
                    if prompt not in used_prompts:
                        used_prompts.add(prompt)
                        options = [correct_opt] + other_answers[:3]
                        random.shuffle(options)
                        generated.append({
                            "question_type": "mcq",
                            "prompt": prompt,
                            "options": options,
                            "answer_key": correct_opt,
                            "explanation": f"From Page {qa['page_number']}: {qa['answer']}",
                            "source_page": qa["page_number"],
                            "concept_hint": q_text[:40]
                        })

        facts = cls.extract_salient_facts(content_pages, max_facts=30)
        if not facts:
            return generated[:target_count]

        # Pool of real terms from the PDF for plausible distractors
        term_pool = [t for t in key_terms if len(t) > 2]
        if len(term_pool) < 6:
            # Supplement from capitalized phrases in facts
            for f in facts:
                caps = re.findall(r"\b[A-Z][a-zA-Z]{3,18}\b", f["sentence"])
                for c in caps:
                    if c not in term_pool and c.lower() not in {"this", "that", "these", "those", "when", "where", "which", "what"}:
                        term_pool.append(c)

        # 1. Definition / Concept Matching Questions (from "X is/refers to Y")
        def_facts = [f for f in facts if f["subject"] and f["predicate"] and len(f["subject"]) <= 40]
        for idx, f in enumerate(def_facts):
            if len(generated) >= target_count:
                break
            subj = f["subject"]
            pred = f["predicate"]
            # Build distractors from other predicates in the SAME PDF!
            other_preds = [
                other["predicate"] for other in def_facts
                if other["subject"] != subj and other["predicate"] and len(other["predicate"]) > 15
            ]
            # Fallback plausible distractors if fewer definitions exist
            fallback_distractors = [
                f"A deprecated legacy mechanism no longer used in modern {subj} workflows",
                f"An optional visual formatting rule unrelated to core {subj} behavior",
                f"A hardware-only constraint that disables {subj} during execution"
            ]
            distractors = other_preds[:3]
            while len(distractors) < 3:
                distractors.append(fallback_distractors[len(distractors)])

            prompt = f"Based on the uploaded document (Page {f['page_number']}), what best describes '{subj}'?"
            if prompt in used_prompts:
                continue
            used_prompts.add(prompt)

            correct_opt = pred[0].upper() + pred[1:] if pred else f"The core principle of {subj}"
            options = [correct_opt] + [d[0].upper() + d[1:] for d in distractors[:3]]
            options = list(dict.fromkeys(options))
            if len(options) < 4:
                continue
            random.shuffle(options)

            generated.append({
                "question_type": "mcq",
                "prompt": prompt,
                "options": options,
                "answer_key": correct_opt,
                "explanation": f"Directly stated on Page {f['page_number']}: \"{f['sentence']}\"",
                "source_page": f["page_number"],
                "concept_hint": subj
            })

        # 2. Key-Term Cloze / Recall Questions (from high-salience PDF sentences)
        for f in facts:
            if len(generated) >= target_count:
                break
            sent = f["sentence"]
            # Find a key term inside this sentence
            matched_term = None
            for t in term_pool:
                if re.search(rf"\b{re.escape(t)}\b", sent, re.IGNORECASE) and len(t) >= 4:
                    matched_term = re.search(rf"\b{re.escape(t)}\b", sent, re.IGNORECASE).group(0)
                    break
            if not matched_term:
                continue

            cloze_sent = re.sub(rf"\b{re.escape(matched_term)}\b", "________", sent, count=1)
            prompt = f"Complete the following statement from Page {f['page_number']}:\n\"{cloze_sent}\""
            if prompt in used_prompts:
                continue

            distractor_terms = [t for t in term_pool if t.lower() != matched_term.lower()]
            random.shuffle(distractor_terms)
            if len(distractor_terms) < 3:
                continue

            used_prompts.add(prompt)
            options = [matched_term] + distractor_terms[:3]
            random.shuffle(options)

            generated.append({
                "question_type": "fill_blank",
                "prompt": prompt,
                "options": options,
                "answer_key": matched_term,
                "explanation": f"From Page {f['page_number']}: \"{sent}\"",
                "source_page": f["page_number"],
                "concept_hint": matched_term
            })

        # 3. Grounded True/False Questions from actual PDF statements
        for f in facts:
            if len(generated) >= target_count:
                break
            sent = f["sentence"]
            prompt = f"True or False (Page {f['page_number']}): {sent}"
            if prompt in used_prompts:
                continue
            used_prompts.add(prompt)
            generated.append({
                "question_type": "true_false",
                "prompt": prompt,
                "options": ["True", "False"],
                "answer_key": "True",
                "explanation": f"Verified directly from Page {f['page_number']} of your uploaded PDF: \"{sent}\"",
                "source_page": f["page_number"],
                "concept_hint": f["subject"] or "Document Fact"
            })

        return generated[:target_count]

    @classmethod
    def is_skippable_page(cls, page_text: str) -> bool:
        """
        Determines whether a PDF page is a non-substantive cover page, title page,
        or Table of Contents / Index page that should be skipped during explanation & quiz synthesis.
        """
        if not page_text or len(page_text.strip()) < 40:
            return True

        stripped = page_text.strip()
        lower = stripped.lower()
        lines = [ln.strip() for ln in stripped.splitlines() if ln.strip()]

        # 1. Table of Contents / Index page detection
        toc_keywords = ("table of contents", "contents", "index", "syllabus", "topics covered", "course outline")
        has_toc_header = any(kw in lower[:250] for kw in toc_keywords)
        # Count lines ending with a page number or having dot leaders (e.g., "Joins ....... 14")
        numbered_index_lines = sum(
            1 for ln in lines
            if re.search(r'(\.{2,}\s*\d+|\s+\d{1,3})$', ln) and len(ln) < 90
        )
        if (has_toc_header and numbered_index_lines >= 2) or (len(lines) >= 4 and numbered_index_lines >= max(3, len(lines) // 2)):
            return True

        # 2. Cover / Title / Heading-only page detection (e.g., "Complete Notes on SQL")
        cover_keywords = (
            "complete notes", "lecture notes", "study notes", "prepared by",
            "submitted by", "department of", "notes on ", "handbook", "cheat sheet",
            "welcome to", "edition", "copyright"
        )
        sentence_count = len(re.findall(r'[a-zA-Z]{3,}\.', stripped))
        if len(stripped) < 260 and sentence_count <= 1:
            if any(kw in lower for kw in cover_keywords) or len(lines) <= 5:
                return True

        return False

    @classmethod
    def generate_pdf_flashcards(
        cls,
        page_texts: List[Tuple[int, str]],
        key_terms: List[str],
        max_cards: int = 6
    ) -> List[Dict[str, str]]:
        """
        Generates real, document-grounded Q&A flashcards from substantive PDF pages.
        """
        # Filter out cover/index pages
        content_pages = [(p, t) for p, t in page_texts if not cls.is_skippable_page(t)]
        if not content_pages:
            content_pages = page_texts

        cards: List[Dict[str, str]] = []
        used_questions = set()

        # Priority 0: Use actual Q&A pairs if this is an Interview / Q&A PDF
        qa_pairs = cls.extract_qa_pairs(content_pages, max_pairs=max_cards)
        for qa in qa_pairs:
            if len(cards) >= max_cards:
                break
            q = qa["question"]
            if q.lower() not in used_questions:
                used_questions.add(q.lower())
                cards.append({
                    "q": q,
                    "a": f"{qa['answer']} (Page {qa['page_number']})",
                    "page": str(qa["page_number"])
                })

        facts = cls.extract_salient_facts(content_pages, max_facts=25)

        # 1. Definition-based flashcards
        for f in facts:
            if len(cards) >= max_cards:
                break
            if f["subject"] and f["predicate"]:
                q = f"What is {f['subject']}?"
                if q.lower() in used_questions:
                    continue
                used_questions.add(q.lower())
                a = f"{f['predicate'][0].upper()}{f['predicate'][1:]}. (Page {f['page_number']})"
                cards.append({"q": q, "a": a, "page": str(f["page_number"])})

        # 2. Key-term contextual flashcards from salient sentences
        for f in facts:
            if len(cards) >= max_cards:
                break
            sent = f["sentence"]
            matched_term = None
            for t in key_terms:
                if len(t) >= 4 and re.search(rf"\b{re.escape(t)}\b", sent, re.IGNORECASE):
                    matched_term = t
                    break
            if matched_term:
                q = f"How does the document explain '{matched_term}'?"
                if q.lower() in used_questions:
                    continue
                used_questions.add(q.lower())
                cards.append({"q": q, "a": f"{sent} (Page {f['page_number']})", "page": str(f["page_number"])})

        # 3. Remaining salient facts
        for f in facts:
            if len(cards) >= max_cards:
                break
            q = f"Key Concept Check (Page {f['page_number']}): What important rule or fact is covered here?"
            if q.lower() in used_questions:
                continue
            used_questions.add(q.lower())
            cards.append({"q": q, "a": f["sentence"], "page": str(f["page_number"])})

        return cards[:max_cards]

    @classmethod
    def select_visual_concept_image(cls, text_or_title: str) -> Optional[str]:
        """
        Determines whether a topic/PDF benefits from a realistic AI visual illustration.
        Returns the image path if visually helpful, or None if no image is required.
        """
        lower = (text_or_title or "").lower()
        if any(k in lower for k in ["sql", "database", "rdbms", "join", "primary key", "foreign key", "schema", "table", "normalization", "acid", "query"]):
            return "/images/concepts/database-visual.jpg"
        if any(k in lower for k in ["physics", "mechanics", "kinematics", "force", "velocity", "acceleration", "gravity", "energy", "momentum", "newton", "wave", "circuit", "ohm"]):
            return "/images/concepts/physics-visual.jpg"
        if any(k in lower for k in ["chemistry", "chemical", "molecule", "atom", "bond", "reaction", "acid", "organic", "periodic", "covalent"]):
            return "/images/concepts/chemistry-visual.jpg"
        if any(k in lower for k in ["algorithm", "computer", "architecture", "neural", "data structure", "tree", "graph", "network", "operating system", "compiler", "cpu"]):
            return "/images/concepts/computing-visual.jpg"
        return None

