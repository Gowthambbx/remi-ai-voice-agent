"""Remi's six declared tools. Gemini can ONLY change data through these.

Guardrail: write_claim_status refuses money outcomes unless a human specialist decision is on record.
"""
from __future__ import annotations

from typing import TYPE_CHECKING, Any

from google.genai import types

from store import store

if TYPE_CHECKING:
    from call_session import CallSession

S = types.Schema
STR = lambda d: S(type="STRING", description=d)  # noqa: E731

DECLARATIONS = [
    types.FunctionDeclaration(
        name="get_claim",
        description="Fetch the claim record from the billing system: patient, payer, amounts, dates, denial, clearinghouse proof.",
        parameters=S(type="OBJECT", properties={"claim_id": STR("Claim ID, e.g. CLM-4471")}, required=["claim_id"]),
    ),
    types.FunctionDeclaration(
        name="lookup_playbook",
        description="Look up the payer playbook rules (timely filing limits, reprocessing, authentication, escalation). Use before stating any payer rule.",
        parameters=S(type="OBJECT", properties={"payer": STR("Payer name"), "topic": STR("Optional topic, e.g. 'timely filing'")}, required=["payer"]),
    ),
    types.FunctionDeclaration(
        name="dial_payer",
        description="Place the call to the payer's provider-services line. Returns 'connected' when a representative answers.",
        parameters=S(type="OBJECT", properties={"payer": STR("Payer name"), "claim_id": STR("Claim ID")}, required=["payer", "claim_id"]),
    ),
    types.FunctionDeclaration(
        name="write_claim_status",
        description="Write the call outcome to the claim. Money outcomes (Reprocessing, Approved, Adjusted) need a specialist decision first.",
        parameters=S(
            type="OBJECT",
            properties={
                "claim_id": STR("Claim ID"),
                "status": STR("New status: Denied, In Review, Pending Info, Reprocessing, Adjusted, Appealed, Paid, Written Off, Callback"),
                "reference": STR("Payer reference number captured on the call"),
                "timeline": STR("Expected turnaround, e.g. '14 days'"),
                "summary": STR("One-sentence call summary"),
            },
            required=["claim_id", "status", "summary"],
        ),
    ),
    types.FunctionDeclaration(
        name="create_task",
        description="Create a follow-up task for the AR team.",
        parameters=S(type="OBJECT", properties={"claim_id": STR("Claim ID"), "description": STR("What to do"), "due_in_days": S(type="INTEGER")}, required=["claim_id", "description"]),
    ),
    types.FunctionDeclaration(
        name="request_transfer",
        description="Warm transfer to the human billing specialist. Use for ANY money decision, a request for a person, conflicting info, or uncertainty.",
        parameters=S(type="OBJECT", properties={"reason": STR("Why a human is needed"), "summary": STR("One-sentence summary of the call so far")}, required=["reason", "summary"]),
    ),
]

MONEY_STATUSES = {"reprocessing", "approved", "adjusted", "written off", "write-off", "settled", "recouped"}


async def execute(call: "CallSession", name: str, args: dict[str, Any]) -> dict[str, Any]:
    if name == "get_claim":
        claim = store.get_claim(args.get("claim_id", call.claim_id))
        return {"found": False} if not claim else {"found": True, "claim": claim, "provider": {"npi": "1999999984", "tax_id_last4": "0421", "name": "Sunrise Family Clinic"}}

    if name == "lookup_playbook":
        pb = store.playbook(args.get("payer", ""))
        if not pb:
            return {"found": False, "note": "No playbook for this payer. Do not state payer rules from memory."}
        topic = (args.get("topic") or "").lower()
        rules = [r for r in pb["rules"] if not topic or any(w in (r["title"] + " " + r["body"]).lower() for w in topic.split())] or pb["rules"]
        await call.set_source(f"{pb['payer']} playbook {pb['version']} · " + ", ".join(r["tag"] + " " + r["title"] for r in rules[:2]), rules[0]["body"])
        return {"found": True, "payer": pb["payer"], "version": pb["version"], "rules": rules}

    if name == "dial_payer":
        return await call.dial()

    if name == "write_claim_status":
        claim = store.get_claim(args.get("claim_id", call.claim_id))
        if not claim:
            return {"ok": False, "error": "claim not found"}
        status = str(args.get("status", "")).strip()
        if status.lower() in MONEY_STATUSES and call.decision is None:
            store.log("guardrail", "blocked", f"write_claim_status {status} without specialist decision")
            return {"ok": False, "error": "BLOCKED: this outcome needs a specialist decision. Call request_transfer first."}
        claim["status"] = status.title() if status.islower() else status
        if args.get("reference"):
            claim["reference"] = args["reference"]
        claim["timeline"] = args.get("timeline")
        claim["summary"] = args.get("summary")
        claim["decision"] = call.decision
        store.log("remi", "write_claim_status", f"{claim['id']} status={claim['status']} ref={claim.get('reference')}")
        await call.claim_written(claim)
        return {"ok": True, "claim_id": claim["id"], "status": claim["status"]}

    if name == "create_task":
        task = {"claim_id": args.get("claim_id", call.claim_id), "description": args.get("description", ""), "due_in_days": args.get("due_in_days", 14)}
        store.tasks.append(task)
        store.log("remi", "create_task", f"{task['claim_id']}: {task['description']}")
        await call.system_line(f"Follow-up task created · {task['description']}")
        return {"ok": True, "task": task}

    if name == "request_transfer":
        return await call.request_transfer(args.get("reason", ""), args.get("summary", ""))

    return {"error": f"unknown tool {name}"}
