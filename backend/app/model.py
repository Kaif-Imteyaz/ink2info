"""
MedGemma model loader with quantization support.

Also supports OpenAI GPT-4 Vision API.
"""

import base64
import logging
import os
from io import BytesIO
from pathlib import Path
from typing import Tuple, Any

from dotenv import load_dotenv
from PIL import Image

# Load environment variables from .env file (explicit path, override existing vars)
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(env_path, override=True)

logger = logging.getLogger(__name__)

# OpenAI configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

# Model configuration
GGUF_MODEL_ID = "unsloth/medgemma-1.5-4b-it-GGUF"
GGUF_FILENAME = "medgemma-1.5-4b-it-Q4_K_M.gguf"
TRANSFORMERS_MODEL_ID = "google/medgemma-1.5-4b-it"

# Get HF token from environment
HF_TOKEN = os.getenv("HF_TOKEN")

# Global model instances (singleton pattern)
_model = None
_processor = None
_model_info = {
    "model_id": "unknown",
    "device": "unknown",
    "quantization": "none",
    "backend": "unknown"
}


def get_device() -> str:
    """Determine the best available device."""
    try:
        import torch
        if torch.cuda.is_available():
            return "cuda"
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
    except ImportError:
        pass
    return "cpu"


def image_to_base64(image: Image.Image) -> str:
    """Convert PIL Image to base64 string."""
    buffered = BytesIO()
    image.save(buffered, format="PNG")
    return base64.b64encode(buffered.getvalue()).decode("utf-8")


def load_model_openai() -> Tuple[Any, Any]:
    """
    Initialize OpenAI client for GPT-4 Vision API.
    Returns (client, None) if successful.
    """
    from openai import OpenAI

    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise ValueError("OPENAI_API_KEY not set in environment")

    logger.info("Initializing OpenAI client...")
    client = OpenAI(api_key=api_key)

    logger.info(f"OpenAI client initialized (model: {OPENAI_MODEL})")
    return client, None


def _generate_with_openai(client, image: Image.Image, prompt: str, max_tokens: int, temperature: float) -> str:
    """Generate using OpenAI GPT-4 Vision API."""
    # Convert image to base64
    b64_image = image_to_base64(image)

    response = client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": prompt
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/png;base64,{b64_image}",
                            "detail": "high"
                        }
                    }
                ]
            }
        ],
        max_tokens=max_tokens,
        temperature=temperature
    )

    return response.choices[0].message.content.strip()


def load_model_gguf() -> Tuple[Any, Any]:
    """
    Try to load model using llama-cpp-python with GGUF format.
    Returns (model, None) if successful.
    """
    from llama_cpp import Llama
    from huggingface_hub import hf_hub_download

    logger.info(f"Downloading GGUF model from {GGUF_MODEL_ID}...")

    model_path = hf_hub_download(
        repo_id=GGUF_MODEL_ID,
        filename=GGUF_FILENAME,
        token=HF_TOKEN
    )

    logger.info(f"Loading GGUF model from {model_path}...")

    device = get_device()
    n_gpu_layers = -1 if device == "cuda" else 0

    model = Llama(
        model_path=model_path,
        n_ctx=2048,
        n_gpu_layers=n_gpu_layers,
        verbose=False,
        chat_format="gemma"
    )

    logger.info(f"GGUF model loaded (GPU layers: {n_gpu_layers})")
    return model, None


def load_model_transformers_quantized() -> Tuple[Any, Any]:
    """
    Load model using transformers with BitsAndBytes 4-bit quantization.
    """
    import torch
    from transformers import AutoProcessor, AutoModelForImageTextToText, BitsAndBytesConfig

    logger.info(f"Loading {TRANSFORMERS_MODEL_ID} with 4-bit quantization...")

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_compute_dtype=torch.float16,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
    )

    processor = AutoProcessor.from_pretrained(TRANSFORMERS_MODEL_ID, token=HF_TOKEN)

    # Use explicit device instead of device_map="auto" to avoid meta tensor issues
    device = "cuda" if torch.cuda.is_available() else "cpu"

    model = AutoModelForImageTextToText.from_pretrained(
        TRANSFORMERS_MODEL_ID,
        quantization_config=bnb_config,
        device_map={"": 0} if device == "cuda" else None,  # Load to GPU 0
        torch_dtype=torch.float16,
        trust_remote_code=True,
        token=HF_TOKEN,
        low_cpu_mem_usage=True,
    )
    model.eval()

    # Verify model is on correct device
    logger.info(f"Model device: {next(model.parameters()).device}")

    logger.info("Model loaded with BitsAndBytes 4-bit quantization")
    return model, processor


def load_model_transformers_8bit() -> Tuple[Any, Any]:
    """
    Load model using transformers with 8-bit quantization (easier to install).
    """
    import torch
    from transformers import AutoProcessor, AutoModelForImageTextToText, BitsAndBytesConfig

    logger.info(f"Loading {TRANSFORMERS_MODEL_ID} with 8-bit quantization...")

    bnb_config = BitsAndBytesConfig(
        load_in_8bit=True,
    )

    processor = AutoProcessor.from_pretrained(TRANSFORMERS_MODEL_ID, token=HF_TOKEN)

    device = "cuda" if torch.cuda.is_available() else "cpu"

    model = AutoModelForImageTextToText.from_pretrained(
        TRANSFORMERS_MODEL_ID,
        quantization_config=bnb_config,
        device_map={"": 0} if device == "cuda" else None,
        trust_remote_code=True,
        token=HF_TOKEN,
        low_cpu_mem_usage=True,
    )
    model.eval()

    logger.info(f"Model loaded with 8-bit quantization on {next(model.parameters()).device}")
    return model, processor


def load_model_transformers_fp16() -> Tuple[Any, Any]:
    """
    Load model using transformers with FP16 (no quantization, needs more VRAM).
    """
    import torch
    from transformers import AutoProcessor, AutoModelForImageTextToText

    logger.info(f"Loading {TRANSFORMERS_MODEL_ID} with FP16...")

    processor = AutoProcessor.from_pretrained(TRANSFORMERS_MODEL_ID, token=HF_TOKEN)

    device = "cuda" if torch.cuda.is_available() else "cpu"

    model = AutoModelForImageTextToText.from_pretrained(
        TRANSFORMERS_MODEL_ID,
        device_map={"": 0} if device == "cuda" else None,
        torch_dtype=torch.float16,
        trust_remote_code=True,
        token=HF_TOKEN,
        low_cpu_mem_usage=True,
    )
    model.eval()

    logger.info(f"Model loaded with FP16 on {next(model.parameters()).device}")
    return model, processor


def initialize_model(force_reload: bool = False) -> None:
    """
    Initialize the model singleton.
    Checks INFERENCE_BACKEND env var: 'openai' uses OpenAI API, 'gemma' uses local model.
    For local model, tries: GGUF -> 4-bit -> 8-bit -> FP16
    """
    global _model, _processor, _model_info

    if _model is not None and not force_reload:
        logger.info("Model already loaded, skipping initialization")
        return

    # Check which backend to use
    inference_backend = os.getenv("INFERENCE_BACKEND", "gemma")
    logger.info(f"Inference backend selected: {inference_backend}")

    # Use OpenAI if selected
    if inference_backend == "openai":
        try:
            _model, _processor = load_model_openai()
            _model_info["model_id"] = OPENAI_MODEL
            _model_info["device"] = "cloud"
            _model_info["quantization"] = "none"
            _model_info["backend"] = "openai"
            return
        except Exception as e:
            logger.error(f"OpenAI initialization failed: {e}")
            raise RuntimeError(f"Failed to initialize OpenAI: {e}")

    # Use local Gemma model
    device = get_device()
    _model_info["device"] = device
    logger.info(f"Initializing model on device: {device}")

    # Try GGUF first (smallest memory footprint)
    try:
        _model, _processor = load_model_gguf()
        _model_info["model_id"] = GGUF_MODEL_ID
        _model_info["quantization"] = "GGUF-Q4_K_M"
        _model_info["backend"] = "llama-cpp"
        return
    except ImportError:
        logger.info("llama-cpp-python not installed, trying transformers...")
    except Exception as e:
        logger.warning(f"GGUF loading failed: {e}")

    # Try 4-bit quantization (needs bitsandbytes)
    if device == "cuda":
        try:
            _model, _processor = load_model_transformers_quantized()
            _model_info["model_id"] = TRANSFORMERS_MODEL_ID
            _model_info["quantization"] = "4bit-bnb"
            _model_info["backend"] = "transformers"
            return
        except Exception as e:
            logger.warning(f"4-bit loading failed: {e}")

        # Try 8-bit quantization
        try:
            _model, _processor = load_model_transformers_8bit()
            _model_info["model_id"] = TRANSFORMERS_MODEL_ID
            _model_info["quantization"] = "8bit-bnb"
            _model_info["backend"] = "transformers"
            return
        except Exception as e:
            logger.warning(f"8-bit loading failed: {e}")

    # Try FP16 (needs more VRAM)
    try:
        _model, _processor = load_model_transformers_fp16()
        _model_info["model_id"] = TRANSFORMERS_MODEL_ID
        _model_info["quantization"] = "fp16"
        _model_info["backend"] = "transformers"
        return
    except Exception as e:
        logger.error(f"All loading methods failed: {e}")
        raise RuntimeError(f"Failed to load model: {e}")


def get_model() -> Tuple[Any, Any]:
    """Get the model and processor instances."""
    if _model is None:
        raise RuntimeError("Model not initialized. Call initialize_model() first.")
    return _model, _processor


def get_model_info() -> dict:
    """Get information about the loaded model."""
    return _model_info.copy()


def generate_from_image(
    image: Image.Image,
    prompt: str,
    max_new_tokens: int = 768,
    temperature: float = 0.1,
    do_sample: bool = False
) -> str:
    """
    Generate text from an image using the loaded model.
    """
    model, processor = get_model()

    # Check backend type
    backend = _model_info.get("backend")
    if backend == "openai":
        return _generate_with_openai(model, image, prompt, max_new_tokens, temperature)
    elif backend == "llama-cpp":
        return _generate_with_gguf(model, image, prompt, max_new_tokens, temperature)
    else:
        return _generate_with_transformers(model, processor, image, prompt, max_new_tokens, temperature, do_sample)


def _generate_with_gguf(model, image: Image.Image, prompt: str, max_tokens: int, temperature: float) -> str:
    """Generate using llama-cpp-python model (text-only, no image support)."""
    response = model.create_chat_completion(
        messages=[{"role": "user", "content": prompt}],
        max_tokens=max_tokens,
        temperature=temperature if temperature > 0 else 0.01,
    )
    return response["choices"][0]["message"]["content"].strip()


def _generate_with_transformers(model, processor, image: Image.Image, prompt: str,
                                 max_tokens: int, temperature: float, do_sample: bool) -> str:
    """Generate using transformers model with vision support."""
    import torch

    messages = [
        {
            "role": "user",
            "content": [
                {"type": "image", "image": image},
                {"type": "text", "text": prompt}
            ]
        }
    ]

    inputs = processor.apply_chat_template(
        messages,
        add_generation_prompt=True,
        tokenize=True,
        return_dict=True,
        return_tensors="pt"
    )

    device = next(model.parameters()).device
    inputs = {k: v.to(device) if hasattr(v, 'to') else v for k, v in inputs.items()}

    generation_config = {
        "max_new_tokens": max_tokens,
        "do_sample": do_sample,
        "pad_token_id": processor.tokenizer.pad_token_id,
    }

    if do_sample:
        generation_config["temperature"] = temperature

    with torch.no_grad():
        outputs = model.generate(**inputs, **generation_config)

    input_len = inputs["input_ids"].shape[-1]
    generated_tokens = outputs[0][input_len:]
    response = processor.decode(generated_tokens, skip_special_tokens=True)

    return response.strip()


def test_model() -> bool:
    """
    Test the model with a simple inference to verify it works.
    Returns True if successful, False otherwise.
    """
    try:
        logger.info("Testing model with sample inference...")

        # Create a simple test image (white 100x100 image)
        test_image = Image.new("RGB", (100, 100), color="white")

        # Run simple inference
        result = generate_from_image(
            image=test_image,
            prompt="Describe what you see in this image in one sentence.",
            max_new_tokens=50,
            temperature=0.1,
            do_sample=False
        )

        logger.info(f"Model test successful. Output: {result[:100]}...")
        return True

    except Exception as e:
        logger.error(f"Model test failed: {e}")
        return False


def unload_model() -> None:
    """Unload the model to free memory."""
    global _model, _processor

    if _model is not None:
        del _model
        _model = None

    if _processor is not None:
        del _processor
        _processor = None

    try:
        import torch
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except ImportError:
        pass

    logger.info("Model unloaded and memory cleared")
