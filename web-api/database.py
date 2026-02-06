
#Database connection and storage abstraction.

import os
import json
import threading
from pathlib import Path
from typing import Dict, List, Optional, Any
from datetime import datetime

# Check for Supabase configuration
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")

# Try to import supabase - make it optional
_supabase_available = False
_supabase_create_client = None
try:
    from supabase import create_client as _supabase_create_client
    _supabase_available = True
except ImportError:
    print("Warning: supabase package not installed. Using JSON storage.")
    _supabase_available = False

_supabase_client = None
_use_supabase = bool(SUPABASE_URL and SUPABASE_KEY and _supabase_available)


def get_storage_mode() -> str:
    """Get current storage mode."""
    return "supabase" if _use_supabase else "json"


def get_supabase_client():
    """Get or create Supabase client."""
    global _supabase_client
    if not _use_supabase or not _supabase_available:
        return None
    if _supabase_client is None:
        _supabase_client = _supabase_create_client(SUPABASE_URL, SUPABASE_KEY)
    return _supabase_client


#  JSON Storage (Fallback) 

DATA_DIR = Path(__file__).parent / "data"


def json_serializer(obj):
    """Custom JSON serializer for datetime objects."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


class JSONStore:
    """Thread-safe JSON file storage."""

    def __init__(self, filename: str, collection_key: str):
        self.filepath = DATA_DIR / filename
        self.collection_key = collection_key
        self._lock = threading.Lock()
        self._ensure_file_exists()

    def _ensure_file_exists(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if not self.filepath.exists():
            self._write_data({self.collection_key: []})

    def _read_data(self) -> Dict:
        with open(self.filepath, 'r', encoding='utf-8') as f:
            return json.load(f)

    def _write_data(self, data: Dict):
        with open(self.filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, default=json_serializer)

    def get_all(self) -> List[Dict]:
        with self._lock:
            return self._read_data().get(self.collection_key, [])

    def get_by_id(self, id: str) -> Optional[Dict]:
        with self._lock:
            for item in self._read_data().get(self.collection_key, []):
                if item.get('id') == id:
                    return item
            return None

    def get_by_field(self, field: str, value: Any) -> List[Dict]:
        with self._lock:
            return [
                item for item in self._read_data().get(self.collection_key, [])
                if item.get(field) == value
            ]

    def create(self, item: Dict) -> Dict:
        with self._lock:
            data = self._read_data()
            now = datetime.utcnow().isoformat()
            if "created_at" not in item or item["created_at"] is None:
                item["created_at"] = now
            if "updated_at" not in item or item["updated_at"] is None:
                item["updated_at"] = now
            data[self.collection_key].append(item)
            self._write_data(data)
            return item

    def update(self, id: str, updates: Dict) -> Optional[Dict]:
        with self._lock:
            data = self._read_data()
            for i, item in enumerate(data.get(self.collection_key, [])):
                if item.get('id') == id:
                    data[self.collection_key][i].update(updates)
                    data[self.collection_key][i]['updated_at'] = datetime.utcnow().isoformat()
                    self._write_data(data)
                    return data[self.collection_key][i]
            return None

    def delete(self, id: str) -> bool:
        with self._lock:
            data = self._read_data()
            original_len = len(data.get(self.collection_key, []))
            data[self.collection_key] = [
                item for item in data.get(self.collection_key, [])
                if item.get('id') != id
            ]
            if len(data[self.collection_key]) < original_len:
                self._write_data(data)
                return True
            return False

    def query(self, filters: Dict[str, Any]) -> List[Dict]:
        with self._lock:
            results = self._read_data().get(self.collection_key, [])
            for field, value in filters.items():
                results = [item for item in results if item.get(field) == value]
            return results


#  Supabase Storage 

class SupabaseStore:
    """Supabase database storage."""

    def __init__(self, table_name: str):
        self.table_name = table_name

    def _get_table(self):
        client = get_supabase_client()
        if not client:
            raise RuntimeError("Supabase not configured")
        return client.table(self.table_name)

    def get_all(self) -> List[Dict]:
        try:
            return self._get_table().select("*").execute().data or []
        except Exception as e:
            print(f"Supabase error: {e}")
            return []

    def get_by_id(self, id: str) -> Optional[Dict]:
        try:
            result = self._get_table().select("*").eq("id", id).single().execute()
            return result.data
        except:
            return None

    def get_by_field(self, field: str, value: Any) -> List[Dict]:
        try:
            return self._get_table().select("*").eq(field, value).execute().data or []
        except Exception as e:
            print(f"Supabase error: {e}")
            return []

    def create(self, item: Dict) -> Dict:
        now = datetime.utcnow().isoformat()
        if "created_at" not in item or item["created_at"] is None:
            item["created_at"] = now
        if "updated_at" not in item or item["updated_at"] is None:
            item["updated_at"] = now
        result = self._get_table().insert(item).execute()
        return result.data[0] if result.data else item

    def update(self, id: str, updates: Dict) -> Optional[Dict]:
        updates["updated_at"] = datetime.utcnow().isoformat()
        result = self._get_table().update(updates).eq("id", id).execute()
        return result.data[0] if result.data else None

    def delete(self, id: str) -> bool:
        result = self._get_table().delete().eq("id", id).execute()
        return bool(result.data)

    def query(self, filters: Dict[str, Any]) -> List[Dict]:
        query = self._get_table().select("*")
        for field, value in filters.items():
            query = query.eq(field, value)
        return query.execute().data or []


#  Store Instances 

def _create_store(table_name: str, collection_key: str):
    """Create appropriate store based on configuration."""
    if _use_supabase:
        return SupabaseStore(table_name)
    return JSONStore(f"{table_name}.json", collection_key)


users_store = _create_store("users", "users")
patients_store = _create_store("patients", "patients")
prescriptions_store = _create_store("prescriptions", "prescriptions")
appointments_store = _create_store("appointments", "appointments")
external_accounts_store = _create_store("external_accounts", "external_accounts")

print(f"Web API using {get_storage_mode()} storage")
