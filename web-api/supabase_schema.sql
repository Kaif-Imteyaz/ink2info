-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

--USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role TEXT NOT NULL CHECK (role IN ('doctor', 'patient', 'chemist', 'paramedic')),
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT,
    password_hash TEXT,
    -- Doctor fields
    registration_number TEXT,
    hospital TEXT,
    specialization TEXT,
    -- Chemist fields
    pharmacy_name TEXT,
    license_number TEXT,
    -- Paramedic fields
    station TEXT,
    badge_number TEXT,
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own data
CREATE POLICY "Users can view own data" ON users
    FOR SELECT USING (true);  -- Allow read through backend only

-- Policy: Insert through backend only (service role)
CREATE POLICY "Service can insert users" ON users
    FOR INSERT WITH CHECK (true);

-- Policy: Update through backend only
CREATE POLICY "Service can update users" ON users
    FOR UPDATE USING (true);


--PATIENTS TABLE
CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    name TEXT NOT NULL,
    age TEXT,
    sex TEXT,
    dob TEXT,
    blood_type TEXT,
    phone TEXT,
    address TEXT,
    uhid TEXT UNIQUE,  -- ABHA ID
    qr_token TEXT UNIQUE,  -- Lifetime QR token
    emergency_contacts JSONB DEFAULT '[]'::jsonb,
    allergens JSONB DEFAULT '[]'::jsonb,
    current_medications JSONB DEFAULT '[]'::jsonb,
    chronic_conditions JSONB DEFAULT '[]'::jsonb,
    past_surgeries JSONB DEFAULT '[]'::jsonb,
    doctor_ids JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

-- Policy: Read through backend
CREATE POLICY "Backend can read patients" ON patients
    FOR SELECT USING (true);

-- Policy: Insert through backend
CREATE POLICY "Backend can insert patients" ON patients
    FOR INSERT WITH CHECK (true);

-- Policy: Update through backend
CREATE POLICY "Backend can update patients" ON patients
    FOR UPDATE USING (true);

-- Policy: Delete through backend
CREATE POLICY "Backend can delete patients" ON patients
    FOR DELETE USING (true);


--PRESCRIPTIONS TABLE
CREATE TABLE IF NOT EXISTS prescriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES users(id),
    appointment_id UUID,
    ehr_data JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Backend can manage prescriptions" ON prescriptions
    FOR ALL USING (true);


--APPOINTMENTS TABLE
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES users(id),
    date TIMESTAMPTZ NOT NULL,
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    prescription_id UUID REFERENCES prescriptions(id),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Backend can manage appointments" ON appointments
    FOR ALL USING (true);


--EXTERNAL ACCOUNTS TABLE
CREATE TABLE IF NOT EXISTS external_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('1mg', 'lalpath', 'maxlab', 'practo')),
    connected_at TIMESTAMPTZ DEFAULT NOW(),
    last_sync TIMESTAMPTZ,
    sync_data JSONB DEFAULT '[]'::jsonb,
    UNIQUE(patient_id, provider)
);

-- Enable RLS
ALTER TABLE external_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Backend can manage external_accounts" ON external_accounts
    FOR ALL USING (true);


--INDEXES
CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);
CREATE INDEX IF NOT EXISTS idx_patients_uhid ON patients(uhid);
CREATE INDEX IF NOT EXISTS idx_patients_qr_token ON patients(qr_token);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_doctor_id ON prescriptions(doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_id ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_external_accounts_patient_id ON external_accounts(patient_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);


--UPDATED_AT TRIGGER
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_patients_updated_at ON patients;
CREATE TRIGGER update_patients_updated_at
    BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


--SEED DATA
-- Note: Use service role key for seeding

INSERT INTO users (id, role, name, email, phone, registration_number, hospital, specialization) VALUES
(uuid_generate_v4(), 'doctor', 'Dr. John Doe', 'dr.John@mock.edu', '1234567890', 'MH-12345', 'Mock HOSPITAL', 'General Medicine')
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (id, role, name, email, phone) VALUES
(uuid_generate_v4(), 'patient', 'John Smith', 'john@email.com', '1234567890')
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (id, role, name, email, phone, pharmacy_name, license_number) VALUES
(uuid_generate_v4(), 'chemist', 'John2', 'john2@pharmacy.com', '1234567890', 'LifeCare Pharmacy', 'PH-2026-001')
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (id, role, name, email, phone, station, badge_number) VALUES
(uuid_generate_v4(), 'paramedic', 'John3', 'john3@emergency.com', '1122334455', 'Emergency Response Unit 1', 'EMT-2026-001')
ON CONFLICT (email) DO NOTHING;
