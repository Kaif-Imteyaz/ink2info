import os
import sys
import uvicorn
from dotenv import load_dotenv

# Load environment variables
load_dotenv()


def print_banner():
    print(" ")


def check_config():
    """Check and display configuration."""
    supabase_url = os.getenv("SUPABASE_URL", "")
    supabase_key = os.getenv("SUPABASE_KEY", "")

    print("\n📋 Configuration:")
    print("─" * 50)

    if supabase_url and supabase_key:
        print(f"  Supabase: Configured")
        print(f"     URL: {supabase_url[:30]}...")
    else:
        print(f"  Supabase: Not configured")
        print(f"     Set SUPABASE_URL and SUPABASE_KEY in .env")

    print("─" * 50)


def main():
    print_banner()
    check_config()

    port = int(os.getenv("WEB_API_PORT", "8001"))

    print(f"\nWeb API on port {port}...")
    print("   Press Ctrl+C to stop\n")

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=True,
        log_level="info",
    )


if __name__ == "__main__":
    main()
