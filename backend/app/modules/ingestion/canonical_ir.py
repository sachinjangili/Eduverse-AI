from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class CanonicalBlock(BaseModel):
    block_type: str = "paragraph"  # heading, paragraph, list, caption, code
    text: str
    bbox: List[float] = []  # [x0, y0, x1, y1]
    confidence: float = 1.0
    order_index: int = 0


class CanonicalAsset(BaseModel):
    asset_id: str
    asset_type: str  # figure, chart, diagram, table, screenshot
    storage_key: str
    caption: str = ""
    alt_description: str = ""
    bbox: List[float] = []
    confidence: float = 1.0
    metadata: Dict[str, Any] = {}


class CanonicalEquation(BaseModel):
    equation_id: str
    latex: str
    mathml: Optional[str] = None
    source_crop_key: Optional[str] = None
    confidence: float = 1.0
    variables: Dict[str, str] = {}
    assumptions: Optional[str] = None
    worked_example: Dict[str, Any] = {}
    verification_status: str = "VERIFIED"
    bbox: List[float] = []


class CanonicalChart(BaseModel):
    chart_id: str
    chart_type: str  # bar, line, scatter, pie, histogram
    title: str = ""
    axes: Dict[str, Any] = {}
    series: List[Any] = []
    values_recovered: bool = False
    confidence: float = 1.0
    source_crop_key: Optional[str] = None


class CanonicalTable(BaseModel):
    table_id: str
    page_number: int
    headers: List[str] = []
    rows: List[List[str]] = []
    row_count: int = 0
    col_count: int = 0
    markdown: str = ""
    bbox: List[float] = []
    confidence: float = 1.0
    crop_storage_key: Optional[str] = None


class CanonicalPage(BaseModel):
    page_number: int  # 1-indexed
    width: float = 595.0
    height: float = 842.0
    preview_storage_key: Optional[str] = None
    extraction_status: str = "SUCCESS"
    blocks: List[CanonicalBlock] = []
    assets: List[CanonicalAsset] = []
    equations: List[CanonicalEquation] = []
    charts: List[CanonicalChart] = []
    tables: List[CanonicalTable] = []


class CanonicalChapter(BaseModel):
    title: str
    order_index: int
    start_page: int
    end_page: int
    concepts: List[str] = []


class CanonicalDocument(BaseModel):
    document_id: str
    filename: str
    mime_type: str
    total_pages: int
    chapters: List[CanonicalChapter] = []
    pages: List[CanonicalPage] = []
    quality_report: Dict[str, Any] = {}
