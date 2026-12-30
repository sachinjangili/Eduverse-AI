"""Conservative lexical evidence checks for document-grounded tutoring.

The checks are deliberately explainable and do not claim semantic entailment.
They distinguish actual indexed text from visual placeholders and filenames.
"""
import re
import unicodedata

_STOP_WORDS = frozenset("""
a an and are as at be been being but by can could did do does explain for from
had has have how i if in into is it its may me might must of on or our please
say says shall should show so than that the their them then there these they
this those through to us was we were what when where whether which who why
will with would you your about according document handout material notes pdf
source provide give tell question answer
""".split())


def normalize_tokens(text: str) -> list[str]:
    """Normalize Unicode text, keeping combining marks in Indic-script words."""
    normalized = unicodedata.normalize("NFKC", text).casefold()
    words: list[str] = []
    current: list[str] = []
    for char in normalized:
        if char.isalnum() or char == "_" or (
            current and unicodedata.category(char).startswith("M")
        ):
            current.append(char)
        elif current:
            words.append("".join(current))
            current = []
    if current:
        words.append("".join(current))

    def normalize_word(word: str) -> str:
        if word in _STOP_WORDS:
            return word
        if word.isascii() and word.endswith("s") and len(word) > 3 and not word.endswith(("ss", "us", "is")):
            return word[:-1]
        if word == "indexing":
            return "index"
        return word

    return [normalize_word(word) for word in words]


def meaningful_terms(text: str) -> set[str]:
    """Remove generic English question words without discarding other scripts."""
    return {word for word in normalize_tokens(text) if word not in _STOP_WORDS and word != "s"}


def evidence_text(content: str, metadata: dict | None) -> str:
    """Exclude generated visual anchors and non-content pages from citations."""
    metadata = metadata or {}
    if metadata.get("grounding_eligible") is False or metadata.get("is_content_page") is False or metadata.get("is_visual_page"):
        return ""
    # Older document records may predate the grounding_eligible metadata flag.
    lines = [
        line for line in content.splitlines()
        if not re.search(
            r"visual handwritten (?:study notes, diagrams, and illustrations from|notes, diagrams, and figures for)",
            line, flags=re.IGNORECASE
        )
    ]
    return "\n".join(lines).strip()


def evidence_coverage(question: str, chunks: list[dict]) -> tuple[float, bool]:
    """Return lexical query coverage and a conservative answerability indicator."""
    required = meaningful_terms(question)
    if not required or not chunks:
        return 0.0, False
    available: set[str] = set()
    for chunk in chunks:
        available.update(meaningful_terms(chunk["content"]))
    matched = required & available
    coverage = len(matched) / len(required)
    explicit_support_question = bool(re.match(
        r"^\s*(?:does|do|did|is|are|can|could|will|would|whether)\b",
        question, flags=re.IGNORECASE,
    ))
    if explicit_support_question or len(required) <= 3:
        return coverage, required <= available
    # A longer, multi-part question may have partial evidence. The tutor labels
    # general supplementary explanation separately from retrieved excerpts.
    return coverage, len(matched) >= 2 and coverage >= 0.40
