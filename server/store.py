"""In-memory mock billing system (Level 1). SYNTHETIC data only, no real patients.

Level 2 replacement in progress: store_firestore.py (Firestore). Resets on restart.
"""
from __future__ import annotations

import copy
import time
from typing import Any

PROVIDER = {"name": "Sunrise Family Clinic (synthetic)", "npi": "1999999984", "tax_id_last4": "0421"}

_SEED_CLAIMS: dict[str, dict[str, Any]] = {
    "CLM-4471": {
        "id": "CLM-4471", "patient": "Jordan Sample", "patient_dob": "1984-03-12", "member_id": "W123456789",
        "payer": "Aetna", "billed": 1240, "cpt": "99214", "date_of_service": "2026-08-21", "submitted": "2026-09-02",
        "status": "Denied", "denial": "Timely filing (CO-29)", "clearinghouse_ack": {"id": "ACK-55120", "accepted_on": "2026-09-02"},
        "reference": None, "notes": "Clearinghouse acceptance report on file shows submission inside the 90-day window.",
    },
    "CLM-4502": {
        "id": "CLM-4502", "patient": "Avery Testwell", "patient_dob": "1991-07-30", "member_id": "U778812004",
        "payer": "Cigna", "billed": 865, "cpt": "97110", "date_of_service": "2026-09-05", "submitted": "2026-09-18",
        "status": "Denied", "denial": "Missing information", "clearinghouse_ack": {"id": "ACK-55311", "accepted_on": "2026-09-18"},
        "reference": None, "notes": "Payer did not say which element is missing.",
    },
    "CLM-4519": {
        "id": "CLM-4519", "patient": "Morgan Demo", "patient_dob": "1977-11-02", "member_id": "H300045671",
        "payer": "UnitedHealthcare", "billed": 2310, "cpt": "29881", "date_of_service": "2026-09-19", "submitted": "2026-10-01",
        "status": "In Review", "denial": None, "clearinghouse_ack": {"id": "ACK-55602", "accepted_on": "2026-10-01"},
        "reference": None, "notes": "No response from payer after 45 days.",
    },
}

from scenarios import EXTRA_SCENARIOS  # noqa: E402

for _sc in EXTRA_SCENARIOS.values():
    _SEED_CLAIMS[_sc["claimId"]] = {"id": _sc["claimId"], "payer": _sc["payer"], "reference": None, **_sc["claim"]}

PLAYBOOKS: dict[str, dict[str, Any]] = {
    "Aetna": {"payer": "Aetna", "version": "v3.2", "rules": [
        {"tag": "§1", "title": "Authentication", "body": "Rep verifies NPI, Tax ID last 4, patient DOB and claim number before disclosing status."},
        {"tag": "§4", "title": "Timely filing limit", "body": "90 days from date of service for participating providers. Clearinghouse acceptance report (999/277CA) is accepted as proof of timely filing."},
        {"tag": "§4.2", "title": "Reprocessing request", "body": "Rep may reprocess on call if proof is provided. Always capture reference number and expected turnaround (typically 14 days)."},
        {"tag": "§7", "title": "Escalation", "body": "Approval, write-off or adjustment decisions must be confirmed by the billing specialist. Remi requests transfer."},
    ]},
    "Cigna": {"payer": "Cigna", "version": "v2.1", "rules": [
        {"tag": "§1", "title": "Call reference", "body": "Cigna issues a call reference ID at the start of every call. Capture it before ending."},
        {"tag": "§2", "title": "Missing information denials", "body": "Ask which element is missing (e.g. referring provider NPI). A corrected claim can be resubmitted electronically."},
        {"tag": "§3", "title": "Underpayments", "body": "Compare the paid amount with the contract rate in the claim notes. Accepting a partial adjustment or filing a dispute is a specialist decision."},
        {"tag": "§4", "title": "Payment confirmation", "body": "Always ask for the check or EFT number. If the rep gives two different amounts, flag the conflict and hand off."},
    ]},
    "Humana": {"payer": "Humana", "version": "v1.9", "rules": [
        {"tag": "§3", "title": "Eligibility denials", "body": "Confirm coverage dates and plan type; ask whether another plan (e.g. Medicare Advantage) is on file and capture the call reference."},
        {"tag": "§4", "title": "Claim not on file", "body": "If the payer cannot find a claim, give member ID and DOB; check for ID typos. A clearinghouse ACK is not payer receipt."},
    ]},
    "BCBS": {"payer": "BCBS Texas", "version": "v1.4", "rules": [
        {"tag": "§6", "title": "Prior authorization", "body": "Retro-authorization is reviewed case by case. Any agreement that risks a write-off is a specialist decision: Remi hands off."},
    ]},
    "Anthem": {"payer": "Anthem", "version": "v1.2", "rules": [
        {"tag": "§2", "title": "System outages", "body": "If the payer system is down, never guess a status: capture the call reference and schedule a callback."},
        {"tag": "§5", "title": "Appeal levels", "body": "Second-level appeals are due within 60 days of the first-level decision. Choosing to appeal or accept a denial is a specialist decision."},
    ]},
    "UnitedHealthcare": {"payer": "UnitedHealthcare", "version": "v2.8", "rules": [
        {"tag": "§3", "title": "Timely filing limit", "body": "90 days for participating providers."},
        {"tag": "§5", "title": "Reconsideration", "body": "Reconsideration must be filed within 12 months. Capture case number."},
        {"tag": "§6", "title": "Overpayment recoupment", "body": "Accepting or disputing a recoupment is a money decision for the specialist. Check the claim notes for contract amendments first."},
        {"tag": "§7", "title": "Duplicate denials", "body": "Ask for the original claim number, payment date and EFT trace number."},
    ]},
}


class Store:
    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.claims = copy.deepcopy(_SEED_CLAIMS)
        self.tasks: list[dict[str, Any]] = []
        self.audit: list[dict[str, Any]] = []

    def reset_claim(self, claim_id: str) -> None:
        """Restore one claim to its seed state for a repeat demo, keeping its call-note history."""
        notes = self.claims.get(claim_id, {}).get("call_notes", [])
        if claim_id in _SEED_CLAIMS:
            self.claims[claim_id] = copy.deepcopy(_SEED_CLAIMS[claim_id])
            self.claims[claim_id]["call_notes"] = notes

    def add_note(self, claim_id: str, note: dict[str, Any]) -> None:
        c = self.claims.get(claim_id)
        if c is not None:
            c.setdefault("call_notes", []).insert(0, note)

    def all_notes(self) -> list[dict[str, Any]]:
        return [n for c in self.claims.values() for n in c.get("call_notes", [])]

    def log(self, actor: str, action: str, detail: str) -> dict[str, Any]:
        entry = {"ts": time.time(), "actor": actor, "action": action, "detail": detail}
        self.audit.append(entry)
        return entry

    def get_claim(self, claim_id: str) -> dict[str, Any] | None:
        return self.claims.get(claim_id.strip().upper())

    def playbook(self, payer: str) -> dict[str, Any] | None:
        for name, pb in PLAYBOOKS.items():
            if name.lower() in payer.lower() or payer.lower() in name.lower():
                return pb
        return None


store = Store()
