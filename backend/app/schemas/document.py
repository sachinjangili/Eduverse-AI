from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class DocumentBase(BaseModel):
    filename: str
    file_size: int
    mime_type: str


class DocumentResponse(DocumentBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_id: str
    checksum: str
    processing_status: str
    error_message: Optional[str] = None
    total_pages: int
    quality_report_json: Dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime


class DocumentBlockResponse(BaseModel):
    id: str
    block_type: str
    text: str
    bbox: List[float] = []
    confidence: float
    order_index: int


class EquationResponse(BaseModel):
    id: str
    latex: str
    mathml: Optional[str] = None
    confidence: float
    variables: Dict[str, str] = {}
    assumptions: Optional[str] = None
    worked_example: Dict[str, Any] = {}
    verification_status: str


class ChartResponse(BaseModel):
    id: str
    chart_type: str
    title: str
    axes: Dict[str, Any] = {}
    series: List[Any] = []
    values_recovered: bool
    confidence: float


class DocumentAssetResponse(BaseModel):
    id: str
    asset_type: str
    storage_key: str
    caption: str
    alt_description: str
    confidence: float
    bbox: List[float] = []
    metadata: Dict[str, Any] = {}


class DocumentPageResponse(BaseModel):
    id: str
    page_number: int
    width: float
    height: float
    extraction_status: str
    preview_storage_key: Optional[str] = None
    blocks: List[DocumentBlockResponse] = []
    assets: List[DocumentAssetResponse] = []
    equations: List[EquationResponse] = []
    charts: List[ChartResponse] = []


class ChapterResponse(BaseModel):
    id: str
    title: str
    order_index: int
    start_page: int
    end_page: int
    concepts: List[str] = []


class DocumentStructureResponse(BaseModel):
    document_id: str
    filename: str
    total_pages: int
    processing_status: str
    chapters: List[ChapterResponse] = []
    pages: List[DocumentPageResponse] = []
    quality_report: Dict[str, Any] = {}
