"""CMS Synchronization Router.

Provides unified endpoints for Projects, Skills, Research, and Settings,
persisting all data in the SQL database (via CMSDocument) so updates made
in the CMS Dashboard are immediately reflected on the public Portfolio and
survive server restarts / redeploys when backed by PostgreSQL.
"""

import os
import json
import uuid
import re
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlmodel import Session

from app.core.dependencies import get_current_user, get_db
from app.domains.auth.models import User
from app.domains.cms_sync.models import CMSDocument

logger = logging.getLogger("api")

# Path to the initial seed JSON file (only used when DB rows do not exist yet)
# router.py -> cms_sync -> domains -> app -> apps/api -> data/cms_data.json
API_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SEED_DATA_FILE = os.path.join(API_ROOT, "data", "cms_data.json")

DEFAULT_SECTIONS: Dict[str, Any] = {
    "projects": [],
    "skills": [],
    "rd": [],
    "settings": {}
}

router = APIRouter(tags=["CMS Sync"])


def _load_seed_file() -> Dict[str, Any]:
    """Reads initial seed data from cms_data.json if present."""
    target_path = SEED_DATA_FILE
    if not os.path.exists(target_path):
        alt_path = os.path.join(os.getcwd(), "data", "cms_data.json")
        if os.path.exists(alt_path):
            target_path = alt_path
        else:
            return dict(DEFAULT_SECTIONS)
    try:
        with open(target_path, "r", encoding="utf-8") as f:
            raw = json.load(f)
            return raw if isinstance(raw, dict) else dict(DEFAULT_SECTIONS)
    except Exception as e:
        logger.warning(f"Error reading seed file {target_path}: {e}")
        return dict(DEFAULT_SECTIONS)


def seed_cms_documents(db: Session) -> None:
    """Seeds any missing CMS sections from cms_data.json into the database."""
    seed_data = _load_seed_file()
    changed = False
    now = datetime.now(timezone.utc)

    for key, default_val in DEFAULT_SECTIONS.items():
        existing = db.get(CMSDocument, key)
        if existing is None:
            initial_value = seed_data.get(key, default_val)
            db.add(CMSDocument(
                key=key,
                data=json.dumps(initial_value, ensure_ascii=False),
                updated_at=now
            ))
            changed = True

    if changed:
        db.commit()
        logger.info("Seeded missing CMS documents from cms_data.json into database.")


def get_section(db: Session, key: str) -> Any:
    """Loads a CMS section from the database, auto-seeding if missing."""
    doc = db.get(CMSDocument, key)
    if doc is None:
        seed_cms_documents(db)
        doc = db.get(CMSDocument, key)
    if doc is None:
        return DEFAULT_SECTIONS.get(key, [])
    try:
        return json.loads(doc.data)
    except Exception as e:
        logger.error(f"Failed to parse CMSDocument '{key}': {e}")
        return DEFAULT_SECTIONS.get(key, [])


def save_section(db: Session, key: str, value: Any) -> Any:
    """Upserts a CMS section into the database and commits immediately."""
    serialized = json.dumps(value, ensure_ascii=False)
    now = datetime.now(timezone.utc)
    doc = db.get(CMSDocument, key)
    if doc is None:
        doc = CMSDocument(key=key, data=serialized, updated_at=now)
        db.add(doc)
    else:
        doc.data = serialized
        doc.updated_at = now
        db.add(doc)
    db.commit()
    return value


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9\s-]", "", value or "item").lower()
    return re.sub(r"[\s-]+", "-", slug).strip("-") or str(uuid.uuid4())[:8]


# ==============================================================================
# PROJECTS ENDPOINTS
# ==============================================================================
@router.get("/projects")
async def list_projects(
    public: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    projects = get_section(db, "projects")
    if not isinstance(projects, list):
        projects = []
    return {
        "success": True,
        "data": projects,
        "items": projects,
        "total": len(projects)
    }


@router.get("/projects/{slug_or_id}")
async def get_project(slug_or_id: str, db: Session = Depends(get_db)):
    projects = get_section(db, "projects")
    for p in projects:
        if str(p.get("id")) == slug_or_id or p.get("slug") == slug_or_id:
            return {"success": True, "data": p}
    raise HTTPException(status_code=404, detail="Project not found")


@router.post("/projects/sync")
async def sync_projects(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if not isinstance(payload, list):
        raise HTTPException(status_code=400, detail="Expected a list of projects")
    save_section(db, "projects", payload)
    return {"success": True, "data": payload, "items": payload, "total": len(payload)}


@router.post("/projects", status_code=status.HTTP_201_CREATED)
async def create_project(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if isinstance(payload, list):
        save_section(db, "projects", payload)
        return {"success": True, "data": payload, "items": payload, "total": len(payload)}

    projects: List[Dict[str, Any]] = list(get_section(db, "projects") or [])

    if not payload.get("id"):
        payload["id"] = str(uuid.uuid4())
    if not payload.get("slug"):
        payload["slug"] = _slugify(payload.get("title", "project"))

    existing_idx = None
    for idx, p in enumerate(projects):
        if p.get("id") == payload.get("id") or (payload.get("slug") and p.get("slug") == payload.get("slug")):
            existing_idx = idx
            break

    if existing_idx is not None:
        projects[existing_idx] = {**projects[existing_idx], **payload}
        saved_project = projects[existing_idx]
    else:
        projects.insert(0, payload)
        saved_project = payload

    save_section(db, "projects", projects)
    return {"success": True, "data": saved_project}


@router.put("/projects/{project_id}")
async def update_project(
    project_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    projects: List[Dict[str, Any]] = list(get_section(db, "projects") or [])
    found = False

    for idx, p in enumerate(projects):
        if str(p.get("id")) == project_id or p.get("slug") == project_id:
            projects[idx] = {**p, **payload, "id": p.get("id")}
            found = True
            saved = projects[idx]
            break

    if not found:
        payload["id"] = project_id
        projects.insert(0, payload)
        saved = payload

    save_section(db, "projects", projects)
    return {"success": True, "data": saved}


@router.delete("/projects/{project_id}")
async def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    projects: List[Dict[str, Any]] = list(get_section(db, "projects") or [])
    initial_len = len(projects)
    projects = [p for p in projects if str(p.get("id")) != project_id and p.get("slug") != project_id]

    if len(projects) == initial_len:
        raise HTTPException(status_code=404, detail="Project not found")

    save_section(db, "projects", projects)
    return {"success": True, "message": "Project deleted successfully"}


# ==============================================================================
# SKILLS ENDPOINTS
# ==============================================================================
@router.get("/skills")
async def list_skills(db: Session = Depends(get_db)):
    skills = get_section(db, "skills")
    if not isinstance(skills, list):
        skills = []
    return {
        "success": True,
        "data": skills
    }


@router.post("/skills")
async def save_skills(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if isinstance(payload, list):
        updated = payload
    elif isinstance(payload, dict):
        if "categories" in payload and isinstance(payload["categories"], list):
            updated = payload["categories"]
        else:
            current_skills = list(get_section(db, "skills") or [])
            current_skills.append(payload)
            updated = current_skills
    else:
        raise HTTPException(status_code=400, detail="Invalid skills payload")

    save_section(db, "skills", updated)
    return {"success": True, "data": updated}


# ==============================================================================
# RESEARCH & DEVELOPMENT (R&D) ENDPOINTS
# ==============================================================================
@router.get("/research")
async def list_research(db: Session = Depends(get_db)):
    rd = get_section(db, "rd")
    if not isinstance(rd, list):
        rd = []
    return {
        "success": True,
        "data": rd
    }


@router.post("/research/sync")
async def sync_research(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if not isinstance(payload, list):
        raise HTTPException(status_code=400, detail="Expected a list of research entries")
    save_section(db, "rd", payload)
    return {"success": True, "data": payload}


@router.post("/research", status_code=status.HTTP_201_CREATED)
async def save_research(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if isinstance(payload, list):
        save_section(db, "rd", payload)
        return {"success": True, "data": payload}

    rd_list: List[Dict[str, Any]] = list(get_section(db, "rd") or [])

    if not payload.get("id"):
        payload["id"] = _slugify(payload.get("title", "experiment"))

    existing_idx = None
    for idx, item in enumerate(rd_list):
        if item.get("id") == payload.get("id"):
            existing_idx = idx
            break

    if existing_idx is not None:
        rd_list[existing_idx] = {**rd_list[existing_idx], **payload}
        saved_entry = rd_list[existing_idx]
    else:
        rd_list.insert(0, payload)
        saved_entry = payload

    save_section(db, "rd", rd_list)
    return {"success": True, "data": saved_entry}


@router.delete("/research/{entry_id}")
async def delete_research(
    entry_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rd_list: List[Dict[str, Any]] = list(get_section(db, "rd") or [])
    initial_len = len(rd_list)
    rd_list = [item for item in rd_list if str(item.get("id")) != entry_id]

    if len(rd_list) == initial_len:
        raise HTTPException(status_code=404, detail="Research entry not found")

    save_section(db, "rd", rd_list)
    return {"success": True, "message": "Research entry deleted successfully"}


# ==============================================================================
# SETTINGS ENDPOINTS
# ==============================================================================
@router.get("/settings")
async def get_settings(db: Session = Depends(get_db)):
    data = get_section(db, "settings")
    if not isinstance(data, dict):
        data = {}
    return {
        "success": True,
        "data": data
    }


@router.post("/settings")
async def update_settings(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = await request.json()
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Expected a settings object")
    curr = dict(get_section(db, "settings") or {})
    curr.update(payload)
    save_section(db, "settings", curr)
    return {"success": True, "data": curr}
