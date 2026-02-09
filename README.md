# Ink2Info

A medical prescription digitization system that converts handwritten prescriptions into structured electronic health records (EHR) using AI.


Ink2Info enables doctors to write prescriptions on a digital canvas, automatically extracts the content using AI (Gemma/OpenAI), and provides role-based access to patients, chemists, and paramedics via QR codes.

**Key Benefits:**
- Eliminates illegible handwriting issues
- Structured medication data for pharmacies
- Emergency access for paramedics
- Privacy-preserving (PHI excluded from AI processing)

![alt text](ui/image.png)
## Roles & Features

### Doctor
- Digital prescription writing with canvas-based interface
- AI-powered handwriting extraction
- Patient management dashboard
- View patient history and prescriptions
- Print or export prescriptions
![alt text](ui/image-1.png)
### Patient
- Personal health dashboard
- Universal QR code for sharing records
- View prescription history
- Manage allergies and medications

![alt text](ui/image-2.png)

### Chemist
- Scan patient QR to view prescriptions
- See medications with dosage details
- Allergy warnings displayed
- Search patients by phone/ABHA ID
![alt text](ui/image-3.png)
### Paramedic
- Emergency access via QR scan
- View critical info: allergies, blood type, conditions
- Emergency contact numbers with quick-call
- PIN-protected access
![alt text](ui/image-4.png)

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| Web API | FastAPI, Python |
| Model API | FastAPI, Gemma 7B / OpenAI GPT-4o |
| Canvas | Fabric.js |
| QR | html5-qrcode |
| Storage | JSON files / Supabase |

## Project Structure

```
canva/
├── frontend/          # Next.js app (port 3000)
├── web-api/           # FastAPI - Auth, CRUD, QR (port 8001)
├── backend/           # FastAPI - AI inference (port 8000)
└── ARCHITECTURE.md    # Detailed system documentation
```

## Installation

### Prerequisites

- Node.js 18+
- Python 3.10+
- Git

### 1. Clone the repository

```bash
git clone https://github.com/your-repo/ink2info.git
cd ink2info
```

### 2. Frontend Setup

```bash
cd frontend
npm install
```

### 3. Web API Setup

```bash
cd web-api
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### 4. Model API Setup (Optional - for AI extraction)

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### 5. Environment Variables

Create `.env` in the root directory:

```env
# Frontend
NEXT_PUBLIC_WEB_API_URL=http://localhost:8001
NEXT_PUBLIC_MODEL_API_URL=http://localhost:8000

# Web API
SECRET_KEY=your-secret-key-here
SUPABASE_URL=optional
SUPABASE_KEY=optional

# Model API (choose one)
INFERENCE_BACKEND=openai
OPENAI_API_KEY=your-openai-key

# Or for local Gemma
INFERENCE_BACKEND=gemma
```

## Running the App

### Start all services

**Terminal 1 - Frontend:**
```bash
cd frontend
npm run dev
```

**Terminal 2 - Web API:**
```bash
cd web-api
python main.py
```

**Terminal 3 - Model API (optional):**
```bash
cd backend
python app/main_model.py
```

### Access the app

- Frontend: http://localhost:3000
- Web API: http://localhost:8001
- Model API: http://localhost:8000

## Demo Credentials

### Login
| Role | Email | Password |
|------|-------|----------|
| Doctor | demo@doctor.com | demo1234 |
| Patient | demo@patient.com | demo1234 |
| Chemist | demo@chemist.com | demo1234 |
| Paramedic | demo@paramedic.com | demo1234 |

### QR Scanner Access (PIN: 1234)
| Role | ID |
|------|-----|
| Doctor | doc-001 |
| Chemist | chem-001 |
| Paramedic | para-001 |

## Quick Start Guide

1. **Register as Doctor** - Go to landing page, select "Doctor", register
2. **Add a Patient** - From doctor dashboard, click "Add Patient"
3. **Write Prescription** - Click on patient, then "New Prescription"
4. **Write on Canvas** - Write in the boxes (Vitals, Rx, etc.)
5. **Extract & Save** - Click "Save" to run AI extraction
6. **Patient Access** - Patient can view their QR code from their dashboard
7. **Chemist Scan** - Chemist scans QR to see prescription details

## API Endpoints

### Web API (Port 8001)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/register` | POST | Register user |
| `/api/auth/login` | POST | Login |
| `/api/patients` | GET/POST | List/create patients |
| `/api/prescriptions/with-images` | POST | Save prescription |
| `/api/qr/validate` | POST | Validate QR & get data |

### Model API (Port 8000)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Model status |
| `/v1/extract` | POST | Extract EHR from images |

## Privacy & Security

- **PHI Protection**: Patient identifying info is NOT sent to AI
- **Anonymization**: EHR data is anonymized before storage
- **Role-based Access**: Each role sees only relevant data
- **QR Signing**: QR codes are HMAC-signed to prevent tampering


## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/[name]-feature`)
3. Commit changes (`git commit -m 'Add [name] feature'`)
4. Push to branch (`git push origin feature/[name]-feature`)
5. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) for details.

## Support

For issues or questions, please open a GitHub issue.

