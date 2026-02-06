#!/usr/bin/env python3
"""
Ink2Info Model Backend Runner
"""

import os
import sys
from dotenv import load_dotenv

load_dotenv()

import uvicorn


def select_inference_backend():
    """Display menu to select inference backend."""
    print("""
  Select Inference Backend:
  1) OpenAI API (cloud-based, requires OPENAI_API_KEY)
  2) Gemma (local model, requires GPU for best performance)                                                  
""")

    while True:
        choice = input("Enter your choice (1 or 2): ").strip()

        if choice == "1":
            api_key = os.getenv("OPENAI_API_KEY")
            if not api_key or api_key == "sk-REDACTED_FOR_PRIVACY":
                print("\n Warning: OPENAI_API_KEY not set in .env file!")
                continue_anyway = input("Continue anyway? (y/n): ").strip().lower()
                if continue_anyway != "y":
                    continue
            os.environ["INFERENCE_BACKEND"] = "openai"
            print("\nSelected: OpenAI API")
            return "openai"

        elif choice == "2":
            os.environ["INFERENCE_BACKEND"] = "gemma"
            print("\nSelected: Gemma (Local Model)")
            return "gemma"

        else:
            print("Invalid choice. Please enter 1 or 2.")


def main():
    """Run the Model API server."""
    backend = select_inference_backend()

    host = os.getenv("MODEL_API_HOST", "0.0.0.0")
    port = int(os.getenv("MODEL_API_PORT", "8000"))

    backend_name = "OpenAI API" if backend == "openai" else "Gemma (Local)"
    print(f""" 
Model API: http://{host}:{port}
Backend: {backend_name}

Press Ctrl+C to stop.
""")

    # Check for GPU
    try:
        import torch

        if torch.cuda.is_available():
            print(f"GPU detected: {torch.cuda.get_device_name(0)}")
        else:
            print("No GPU detected. Running on CPU (slow).")
    except ImportError:
        print("PyTorch not installed.")

    print()

    uvicorn.run(
        "app.main_model:app",
        host=host,
        port=port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()
