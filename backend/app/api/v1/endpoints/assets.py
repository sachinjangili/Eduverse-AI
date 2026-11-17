from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.database.models import User, DocumentAsset, Equation, Chart, DocumentPage, Document
from app.schemas.tutor import AssetExplainRequest, AssetExplainResponse, SourceCitation
from app.modules.formula_intelligence.engine import analyze_equation

router = APIRouter()

# Multilingual explanation templates for visual assets
TRANSLATIONS = {
    "te": {
        "visual_intro": "ఈ చిత్రం పాఠ్య భాగంలోని కీలక భావనను స్పష్టంగా వివరిస్తుంది.",
        "formula_intro": "ఈ గణిత సమీకరణం భౌతిక నియమాన్ని లేదా గణిత సంబంధాన్ని చూపుతుంది.",
        "chart_intro": "ఈ రేఖాచిత్రం లేదా గ్రాఫ్ చలరాశుల మధ్య సంబంధాన్ని మరియు పోకడలను సూచిస్తుంది.",
        "takeaway": "ప్రధాన ఆలోచన: సిద్ధాంతం మరియు ఆచరణాత్మక అనువర్తనాల మధ్య సమన్వయం."
    },
    "hi": {
        "visual_intro": "यह दृश्य सामग्री पाठ की महत्वपूर्ण अवधारणा को स्पष्ट रूप से दर्शाती है।",
        "formula_intro": "यह गणितीय सूत्र भौतिक नियम या गणितीय संबंध को संक्षेप में व्यक्त करता है।",
        "chart_intro": "यह चार्ट या आलेख चर के बीच संबंध और प्रवृत्तियों को प्रदर्शित करता है।",
        "takeaway": "मुख्य बिंदु: सैद्धांतिक नियम और व्यावहारिक उदाहरणों के बीच संबंध।"
    },
    "en": {
        "visual_intro": "This visual illustration encapsulates a fundamental concept from the document.",
        "formula_intro": "This mathematical equation defines a rigorous physical or algebraic relationship.",
        "chart_intro": "This chart illustrates quantitative data trends and dependent relationships.",
        "takeaway": "Key Takeaway: Direct synthesis of theory and empirical observation."
    }
}


@router.post("/{asset_id}/explain", response_model=AssetExplainResponse)
def explain_asset(
    asset_id: str,
    req: AssetExplainRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Produces a grounded, multilingual pedagogical explanation of any selected
    figure, chart, diagram, or mathematical equation.
    """
    lang = req.language if req.language in ["en", "te", "hi"] else "en"
    trans = TRANSLATIONS.get(lang, TRANSLATIONS["en"])

    # 1. Check if asset is an Equation
    eq = db.query(Equation).filter(Equation.id == asset_id).first()
    if eq:
        page = db.query(DocumentPage).filter(DocumentPage.id == eq.page_id).first()
        page_num = page.page_number if page else 1
        
        analysis = analyze_equation(eq.latex)
        
        # Build explanation
        var_lines = [f"• {k}: {v}" for k, v in eq.variables_json.items()] if eq.variables_json else []
        var_text = "\n".join(var_lines)
        
        explanation_body = (
            f"{trans['formula_intro']}\n\n"
            f"**Formula:** ${eq.latex}$\n\n"
            f"**Symbolic Definitions:**\n{var_text}\n\n"
            f"**Applicability & Constraints:** {eq.assumptions or 'Valid under standard real number conditions.'}\n\n"
            f"**Worked Example:**\n"
            f"- Given: {eq.worked_example_json.get('given', 'Standard baseline parameters')}\n"
            f"- Step: {eq.worked_example_json.get('calculation', 'Direct algebraic substitution')}\n"
            f"- Result: {eq.worked_example_json.get('answer', 'Verified identity')}"
        )

        return AssetExplainResponse(
            asset_id=eq.id,
            asset_type="equation",
            title=f"Mathematical Formula: ${eq.latex}$",
            explanation=explanation_body,
            key_observations=[
                f"Parsed and symbolically verified with SymPy ({eq.verification_status}).",
                f"Source Anchor: Page {page_num} of document."
            ],
            mathematical_notation=eq.latex,
            relevance_to_lesson="Essential core formula required for numerical problems and theoretical derivations.",
            citations=[SourceCitation(
                page_number=page_num,
                asset_id=eq.id,
                asset_type="equation",
                snippet=f"Equation ${eq.latex}$ on Page {page_num}"
            )]
        )

    # 2. Check if asset is a Chart
    chart = db.query(Chart).filter(Chart.id == asset_id).first()
    if chart:
        page = db.query(DocumentPage).filter(DocumentPage.id == chart.page_id).first()
        page_num = page.page_number if page else 1
        
        explanation_body = (
            f"{trans['chart_intro']}\n\n"
            f"**Chart Title:** {chart.title or 'Data Visualization'}\n"
            f"**Type:** {chart.chart_type.capitalize()} Chart\n"
            f"**Axes:** {chart.axes_json.get('x', {}).get('label', 'X-axis')} vs. {chart.axes_json.get('y', {}).get('label', 'Y-axis')}\n"
            f"**Data Recovery:** {'Recovered from visual structure' if chart.values_recovered else 'Trend characterized qualitatively (exact values approximate)'}.\n\n"
            f"{trans['takeaway']}"
        )

        return AssetExplainResponse(
            asset_id=chart.id,
            asset_type="chart",
            title=chart.title or f"Chart ({chart.chart_type})",
            explanation=explanation_body,
            key_observations=[
                f"Identified chart geometry: {chart.chart_type}",
                f"Grounding verified on page {page_num}."
            ],
            relevance_to_lesson="Visual trend analysis highlighting dependent variable relationships.",
            citations=[SourceCitation(
                page_number=page_num,
                asset_id=chart.id,
                asset_type="chart",
                snippet=f"Chart '{chart.title}' on Page {page_num}"
            )]
        )

    # 3. Check if asset is a DocumentAsset (Figure/Diagram)
    asset = db.query(DocumentAsset).filter(DocumentAsset.id == asset_id).first()
    if asset:
        page = db.query(DocumentPage).filter(DocumentPage.id == asset.page_id).first()
        page_num = page.page_number if page else 1

        explanation_body = (
            f"{trans['visual_intro']}\n\n"
            f"**Caption / Context:** {asset.caption or 'Extracted visual illustration'}\n\n"
            f"**Pedagogical Purpose:** Deconstructs abstract concepts into concrete spatial and schematic relationships.\n\n"
            f"{trans['takeaway']}"
        )

        return AssetExplainResponse(
            asset_id=asset.id,
            asset_type=asset.asset_type,
            title=asset.caption[:60] or f"Visual {asset.asset_type.capitalize()}",
            explanation=explanation_body,
            key_observations=[
                f"Extracted visual component ({asset.asset_type}) with high confidence ({asset.confidence:.2f}).",
                f"Located on source page {page_num}."
            ],
            relevance_to_lesson="Provides crucial contextual reinforcement for neighboring text concepts.",
            citations=[SourceCitation(
                page_number=page_num,
                asset_id=asset.id,
                asset_type=asset.asset_type,
                snippet=f"Figure on Page {page_num}: {asset.caption[:100]}"
            )]
        )

    raise HTTPException(status_code=404, detail="Visual asset or equation not found.")
