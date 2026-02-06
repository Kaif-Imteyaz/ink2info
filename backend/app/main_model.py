"""
Ink2Info Model API - ML inference only
"""
import os
import logging
import time
from contextlib import asynccontextmanager
from pathlib import Path

# Load environment variables from .env file (explicit path, override existing)
from dotenv import load_dotenv
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(env_path, override=True)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .schemas import (
    ExtractRequest,
    ExtractResponse,
    HealthResponse,
    DebugInfo,
)
from .model import initialize_model, get_model_info, unload_model, test_model
from .inference import extract_prescription

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

_start_time = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan - load/unload model."""
    global _start_time
    logger.info("Starting Ink2Info Model API...")
    _start_time = time.time()

    try:
        logger.info("Loading MedGemma model...")
        initialize_model()
        model_info = get_model_info()
        logger.info(f"Model loaded: {model_info['model_id']} ({model_info['quantization']}) on {model_info['device']}")

        if test_model():
            logger.info("Model test passed - ready for inference")
        else:
            logger.warning("Model test failed - inference may not work correctly")
    except Exception as e:
        logger.error(f"Model initialization failed: {e}")
        logger.error("The API will return errors until model is loaded")

    yield

    logger.info("Shutting down Model API...")
    unload_model()
    logger.info("Cleanup complete")


# Create FastAPI app - inference only
app = FastAPI(
    title="Ink2Info Model API",
    description="ML inference for prescription extraction",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://localhost:8001",  # Web API
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    try:
        model_info = get_model_info()
        uptime = int(time.time() - _start_time) if _start_time else 0
        return HealthResponse(
            status="ok",
            model=model_info.get("model_id", "unknown"),
            device=model_info.get("device", "unknown"),
            quantization=model_info.get("quantization", "unknown"),
            uptime_sec=uptime,
        )
    except Exception as e:
        logger.error(f"Health check error: {e}")
        return HealthResponse(
            status="error",
            model="not_loaded",
            device="unknown",
            quantization="unknown",
            uptime_sec=0,
        )


@app.post("/v1/extract", response_model=ExtractResponse)
async def extract_ehr(request: ExtractRequest):
    """Extract structured EHR data from prescription images."""
    logger.info(f"Received extraction request: {request.request_id}")
    start_time = time.time()

    try:
        if not request.boxes:
            raise HTTPException(status_code=400, detail="No box images provided")

        ehr_result, debug_info = extract_prescription(
            boxes=request.boxes,
            options=request.options,
        )

        total_ms = int((time.time() - start_time) * 1000)
        debug_info["timings_ms"]["total"] = total_ms

        logger.info(f"Extraction complete for {request.request_id} in {total_ms}ms")

        response = ExtractResponse(
            request_id=request.request_id,
            status="success",
            result=ehr_result,
        )

        if request.options.return_debug:
            response.debug = DebugInfo(
                timings_ms=debug_info.get("timings_ms", {}),
                raw_outputs=debug_info.get("raw_outputs", {}),
            )

        return response

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Extraction error for {request.request_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "name": "Ink2Info Model API",
        "version": "1.0.0",
        "description": "ML inference for prescription extraction",
        "endpoints": {
            "health": "/health",
            "extract": "/v1/extract"
        },
        "note": "For auth/CRUD operations, use Web API at port 8001"
    }
