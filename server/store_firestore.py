"""Mock billing system on Firestore (us-central1). SYNTHETIC data only, no real patients.

Collections: claims/{id} · playbooks/{payer} · calls/{callId} · audit/{auto} · tasks/{auto} · meta/seed
First start seeds from seed.json (the same synthetic data the website shows).
"""
from __future__ import annotations

import copy
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from google.cloud import firestore

PROJECT = "supernova-516007"
SEED_VERSION = 2
SEED = json.loads((Path(__file__).parent / "seed.json").read_text(encoding="utf-8"))

# Extra detail for the claims Remi demos on (the website's mock has only table fields).
HERO_DETAIL: dict[str, dict[str, Any]] = {
    "CLM-4471": {
        "status": "Denied", "denial": "Timely filing (CO-29)", "reference": None, "date_of_service": "2026-08-21",
        "patient_dob": "1984-03-12", "member_id": "W123456789",
        "clearinghouse_ack": {"id": "ACK-55120", "accepted_on": "2026-09-02"},
        "notes": "Clearinghouse acceptance report on file shows submission inside the 90-day window.",
    },
    "CLM-4502": {
        "date_of_service": "2026-09-05", "patient_dob": "1991-07-30", "member_id": "U778812004",
        "clearinghouse_ack": {"id": "ACK-55311", "accepted_on": "2026-09-18"}, "notes": "Payer did not say which element is missing.",
    },
    "CLM-4519": {
        "date_of_service": "2026-09-19", "patient_dob": "1977-11-02", "member_id": "H300045671",
        "clearinghouse_ack": {"id": "ACK-55602", "accepted_on": "2026-10-01"}, "notes": "No response from payer after 45 days.",
    },
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _seed_claim(c: dict[str, Any]) -> dict[str, Any]:
    doc = {k: v for k, v in c.items() if v is not None}
    doc.setdefault("reference", None)
    doc.update(HERO_DETAIL.get(c["id"], {}))
    doc["synthetic"] = True
    return doc


class Store:
    def __init__(self) -> None:
        self.db = firestore.AsyncClient(project=PROJECT, database="(default)")

    # ---------- seeding ----------
    async def init(self) -> None:
        meta = await self.db.collection("meta").document("seed").get()
        if meta.exists and meta.to_dict().get("version") == SEED_VERSION:
            return
        batch = self.db.batch()
        n = 0
        for c in SEED["claims"]:
            batch.set(self.db.collection("claims").document(c["id"]), _seed_claim(c))
            n += 1
        for p in SEED["playbooks"]:
            batch.set(self.db.collection("playbooks").document(p["payer"]), p)
        for call in SEED["calls"]:
            batch.set(self.db.collection("calls").document(call["id"]), {**call, "synthetic": True, "live": False})
        batch.set(self.db.collection("meta").document("seed"), {"version": SEED_VERSION, "at": now_iso()})
        await batch.commit()
        print(f"[store] seeded {n} claims, {len(SEED['playbooks'])} playbooks, {len(SEED['calls'])} calls")

    async def reset_claim(self, claim_id: str) -> None:
        """Restore one demo claim to its seed state so the demo can be repeated."""
        seed = next((c for c in SEED["claims"] if c["id"] == claim_id), None)
        if seed:
            await self.db.collection("claims").document(claim_id).set(_seed_claim(seed))

    # ---------- claims ----------
    async def get_claim(self, claim_id: str) -> dict[str, Any] | None:
        snap = await self.db.collection("claims").document(claim_id.strip().upper()).get()
        return snap.to_dict() if snap.exists else None

    async def update_claim(self, claim_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        ref = self.db.collection("claims").document(claim_id)
        await ref.set(fields, merge=True)
        return (await ref.get()).to_dict()

    async def list_claims(self) -> list[dict[str, Any]]:
        return [d.to_dict() async for d in self.db.collection("claims").stream()]

    # ---------- playbooks ----------
    async def list_playbooks(self) -> list[dict[str, Any]]:
        return [d.to_dict() async for d in self.db.collection("playbooks").stream()]

    async def playbook(self, payer: str) -> dict[str, Any] | None:
        p = payer.lower()
        for pb in await self.list_playbooks():
            name = pb["payer"].lower()
            if name in p or p in name:
                return pb
        return None

    # ---------- audit + tasks ----------
    async def log(self, actor: str, action: str, detail: str, call_id: str | None = None) -> None:
        await self.db.collection("audit").add({"ts": time.time(), "at": now_iso(), "actor": actor, "action": action, "detail": detail, "callId": call_id})

    async def add_task(self, task: dict[str, Any]) -> None:
        await self.db.collection("tasks").add({**task, "createdAt": now_iso(), "done": False})

    async def list_audit(self, limit: int = 100) -> list[dict[str, Any]]:
        q = self.db.collection("audit").order_by("ts", direction=firestore.Query.DESCENDING).limit(limit)
        return [d.to_dict() async for d in q.stream()]

    async def list_tasks(self) -> list[dict[str, Any]]:
        return [d.to_dict() async for d in self.db.collection("tasks").stream()]

    # ---------- calls ----------
    async def save_call(self, call: dict[str, Any]) -> None:
        await self.db.collection("calls").document(call["id"]).set(copy.deepcopy(call))

    async def list_calls(self) -> list[dict[str, Any]]:
        out = []
        async for d in self.db.collection("calls").stream():
            c = d.to_dict()
            c.pop("transcript", None)  # list view stays light
            out.append(c)
        return sorted(out, key=lambda c: c.get("date", ""), reverse=True)

    async def get_call(self, call_id: str) -> dict[str, Any] | None:
        snap = await self.db.collection("calls").document(call_id).get()
        return snap.to_dict() if snap.exists else None


store = Store()
