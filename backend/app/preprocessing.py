"""
Image preprocessing for handwriting recognition.
"""

import cv2
import numpy as np
from PIL import Image
from typing import Optional


def pil_to_cv2(pil_image: Image.Image) -> np.ndarray:
    """Convert PIL Image to OpenCV format (BGR)."""
    rgb = np.array(pil_image)
    if len(rgb.shape) == 2:
        return rgb  # Already grayscale
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def cv2_to_pil(cv2_image: np.ndarray) -> Image.Image:
    """Convert OpenCV image (BGR) to PIL Image."""
    if len(cv2_image.shape) == 2:
        return Image.fromarray(cv2_image)
    rgb = cv2.cvtColor(cv2_image, cv2.COLOR_BGR2RGB)
    return Image.fromarray(rgb)


def to_grayscale(image: np.ndarray) -> np.ndarray:
    """Convert image to grayscale if not already."""
    if len(image.shape) == 2:
        return image
    return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)


def enhance_contrast(gray: np.ndarray, clip_limit: float = 2.0, tile_size: int = 8) -> np.ndarray:
    """
    Apply CLAHE (Contrast Limited Adaptive Histogram Equalization).

    This improves local contrast, making faint handwriting more visible.

    Args:
        gray: Grayscale image
        clip_limit: Threshold for contrast limiting
        tile_size: Size of grid for histogram equalization

    Returns:
        Contrast-enhanced grayscale image
    """
    clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=(tile_size, tile_size))
    return clahe.apply(gray)


def denoise(gray: np.ndarray, strength: int = 10) -> np.ndarray:
    """
    Apply non-local means denoising.

    Removes noise while preserving stroke edges.

    Args:
        gray: Grayscale image
        strength: Denoising strength (higher = more smoothing)

    Returns:
        Denoised grayscale image
    """
    return cv2.fastNlMeansDenoising(gray, None, strength, 7, 21)


def binarize(gray: np.ndarray, method: str = "otsu") -> np.ndarray:
    """
    Convert grayscale to binary (black strokes on white background).

    Args:
        gray: Grayscale image
        method: "otsu" for Otsu's thresholding, "adaptive" for adaptive threshold

    Returns:
        Binary image
    """
    if method == "otsu":
        _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    elif method == "adaptive":
        binary = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 2
        )
    else:
        # Simple threshold
        _, binary = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY)

    return binary


def sharpen_strokes(gray: np.ndarray) -> np.ndarray:
    """
    Sharpen handwriting strokes for clearer recognition.

    Uses unsharp masking technique.

    Args:
        gray: Grayscale image

    Returns:
        Sharpened grayscale image
    """
    # Gaussian blur
    blurred = cv2.GaussianBlur(gray, (0, 0), 3)
    # Unsharp mask
    sharpened = cv2.addWeighted(gray, 1.5, blurred, -0.5, 0)
    return sharpened


def remove_background_noise(binary: np.ndarray, kernel_size: int = 3) -> np.ndarray:
    """
    Remove small noise spots from binary image.

    Uses morphological operations.

    Args:
        binary: Binary image
        kernel_size: Size of morphological kernel

    Returns:
        Cleaned binary image
    """
    kernel = np.ones((kernel_size, kernel_size), np.uint8)
    # Opening removes small white noise
    cleaned = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
    # Closing fills small holes in strokes
    cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, kernel)
    return cleaned


def normalize_size(image: np.ndarray, target_height: int = 512) -> np.ndarray:
    """
    Resize image while maintaining aspect ratio.

    Args:
        image: Input image
        target_height: Target height in pixels

    Returns:
        Resized image
    """
    h, w = image.shape[:2]
    if h == target_height:
        return image

    scale = target_height / h
    new_w = int(w * scale)
    return cv2.resize(image, (new_w, target_height), interpolation=cv2.INTER_AREA)


def preprocess_handwriting(
    pil_image: Image.Image,
    enhance: bool = True,
    denoise_strength: int = 10,
    binarize_method: Optional[str] = None,
    sharpen: bool = False,
    target_height: Optional[int] = None
) -> Image.Image:
    """
    Full preprocessing pipeline for handwriting images.

    Args:
        pil_image: Input PIL Image
        enhance: Apply CLAHE contrast enhancement
        denoise_strength: Denoising strength (0 to skip)
        binarize_method: "otsu", "adaptive", or None to skip
        sharpen: Apply stroke sharpening
        target_height: Resize to this height (None to skip)

    Returns:
        Preprocessed PIL Image
    """
    # Convert to OpenCV format
    cv_img = pil_to_cv2(pil_image)

    # Convert to grayscale
    gray = to_grayscale(cv_img)

    # Apply preprocessing steps
    if target_height:
        gray = normalize_size(gray, target_height)

    if denoise_strength > 0:
        gray = denoise(gray, denoise_strength)

    if enhance:
        gray = enhance_contrast(gray)

    if sharpen:
        gray = sharpen_strokes(gray)

    if binarize_method:
        gray = binarize(gray, binarize_method)
        gray = remove_background_noise(gray)

    # Convert back to PIL (RGB for model input)
    result = cv2_to_pil(gray)
    if result.mode == "L":
        result = result.convert("RGB")

    return result


def preprocess_for_model(pil_image: Image.Image) -> Image.Image:
    """
    Default preprocessing optimized for MedGemma inference.

    Applies moderate preprocessing that works well for most handwriting.

    Args:
        pil_image: Input PIL Image

    Returns:
        Preprocessed PIL Image ready for model
    """
    return preprocess_handwriting(
        pil_image,
        enhance=True,
        denoise_strength=8,
        binarize_method=None,  # Keep grayscale for better model understanding
        sharpen=True,
        target_height=None  # Keep original size
    )


def preprocess_box_image(
    pil_image: Image.Image,
    box_id: str
) -> Image.Image:
    """
    Box-specific preprocessing based on content type.

    Different boxes may benefit from different preprocessing.

    Args:
        pil_image: Input PIL Image
        box_id: Box identifier

    Returns:
        Preprocessed PIL Image
    """
    # Rx and history boxes often have dense text - lighter preprocessing
    if box_id in ("rx", "history"):
        return preprocess_handwriting(
            pil_image,
            enhance=True,
            denoise_strength=5,
            binarize_method=None,
            sharpen=True,
            target_height=None
        )

    # Vitals and patient info - standard preprocessing
    if box_id in ("vitals", "patient_info"):
        return preprocess_handwriting(
            pil_image,
            enhance=True,
            denoise_strength=10,
            binarize_method=None,
            sharpen=True,
            target_height=None
        )

    # CC and signature - light touch
    return preprocess_handwriting(
        pil_image,
        enhance=True,
        denoise_strength=8,
        binarize_method=None,
        sharpen=False,
        target_height=None
    )
