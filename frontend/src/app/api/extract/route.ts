/** 
 *  API Route: /api/extract : Proxies extraction requests to the Model backend (ML inference).

 */

import { NextRequest, NextResponse } from 'next/server';

// Model API for ML inference (port 8000)
const MODEL_BACKEND_URL = process.env.MODEL_BACKEND_URL || 'http://localhost:8000';

export async function POST(request: NextRequest) {
  try {
    // Get the request body
    const body = await request.json();

    // Forward to Python backend
    const response = await fetch(`${MODEL_BACKEND_URL}/v1/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    // Get response data
    const data = await response.json();

    // Return response with same status
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Extract API error:', error);

    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
        detail: 'Failed to communicate with extraction backend',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  // Health check - verify backend is reachable
  try {
    const response = await fetch(`${MODEL_BACKEND_URL}/health`);
    const data = await response.json();

    return NextResponse.json({
      frontend: 'ok',
      backend: data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        frontend: 'ok',
        backend: 'unreachable',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 503 }
    );
  }
}
