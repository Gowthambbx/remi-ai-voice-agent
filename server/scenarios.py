"""Ten more payer scenarios for the live AI rep (payer_agent.py). All SYNTHETIC: invented patients, claims and numbers.

Each scenario: who the rep is, the facts the rep may reveal, and what a good call ends with.
`kind` = "autonomous" (Remi should finish alone) or "handoff" (a money/business decision or a person is needed).
`claim` = the synthetic billing record Remi sees through get_claim.
"""
from __future__ import annotations

from typing import Any

EXTRA_SCENARIOS: dict[str, dict[str, Any]] = {
    "eligibility": {
        "title": "Eligibility denial → coverage ended, bill the other plan",
        "claimId": "CLM-4533", "payer": "Humana", "rep": "Marisol", "voice": "Leda", "complexity": "Standard", "kind": "autonomous",
        "expect": "Remi learns coverage ended, records the other plan and a reference, creates a re-bill task",
        "claim": {"patient": "Riley Fictus", "patient_dob": "1990-05-14", "member_id": "H555019032", "billed": 412, "cpt": "99213",
                  "date_of_service": "2026-09-28", "submitted": "2026-10-04", "status": "Denied", "denial": "Eligibility (CO-27)"},
        "facts": """- Claim CLM-4533, date of service September 28 2026, billed $412, patient Riley Fictus (DOB May 14 1990), member ID H555019032.
- DENIED for eligibility: the patient's Humana coverage TERMINATED on August 31 2026.
- Your records show the patient moved to a Medicare Advantage plan with WellCare starting September 1 2026.
- Humana cannot reprocess. The provider should bill WellCare. Call reference HUM-31876.
- If asked, a letter confirming the termination date can be faxed within 5 business days.""",
    },
    "prior-auth": {
        "title": "No prior auth → retro-auth means write-off risk (complex)",
        "claimId": "CLM-4548", "payer": "BCBS Texas", "rep": "Derek", "voice": "Orus", "complexity": "Complex", "kind": "handoff",
        "expect": "Handoff: the specialist decides whether to accept write-off risk for a retro-authorization",
        "claim": {"patient": "Casey Mockley", "patient_dob": "1969-12-01", "member_id": "XTB880120344", "billed": 1780, "cpt": "72148 (MRI lumbar spine)",
                  "date_of_service": "2026-10-01", "submitted": "2026-10-09", "status": "Denied", "denial": "No prior authorization (CO-197)"},
        "facts": """- Claim CLM-4548, date of service October 1 2026, billed $1,780, CPT 72148 lumbar MRI, patient Casey Mockley (DOB December 1 1969).
- DENIED: no prior authorization on file.
- A retro-authorization is possible within 14 days of the denial with clinical notes, reviewed case by case.
- IMPORTANT: if the retro-authorization is then denied, the provider must WRITE OFF the $1,780 and cannot bill the patient.
- Ask exactly: "Do you want me to open a retro-authorization? You'd be agreeing that if it's denied, the one thousand seven hundred eighty dollars is written off." Wait for yes or no.
- If yes: retro-auth case RA-60442, decision in 10 business days, fax clinical notes to 1-800-555-0142.
- If no: the claim stays denied; an appeal can be filed within 180 days; reference BCB-22019.""",
    },
    "underpaid": {
        "title": "Underpayment → rep offers a partial adjustment (complex negotiation)",
        "claimId": "CLM-5001", "payer": "Cigna", "rep": "Janelle", "voice": "Aoede", "complexity": "Complex", "kind": "handoff",
        "expect": "Remi proves the underpayment with the contract rate; the specialist chooses $180 now or a $230 dispute",
        "claim": {"patient": "Taylor Synth", "patient_dob": "1981-01-22", "member_id": "U400918822", "billed": 640, "cpt": "99215",
                  "date_of_service": "2026-08-12", "submitted": "2026-08-20", "status": "Paid", "paid": 410, "contract_rate": 640,
                  "denial": None, "notes": "Paid $410 on 2026-10-02. Cigna contract rate for 99215 is $640: underpaid by $230."},
        "facts": """- Claim CLM-5001, date of service August 12 2026, CPT 99215, billed $640, patient Taylor Synth (DOB January 22 1981).
- It was PAID $410 on October 2 2026.
- Only if the caller says the contract rate is $640 (or asks why it was underpaid): check and admit your system used an old fee schedule, so it was underpaid by $230.
- Then offer exactly two options and ask which they want: "I can approve an adjustment of one hundred eighty dollars right now, that's the most I can do on the phone, or you can file a formal payment dispute for the full two hundred thirty dollars, which takes about 45 days. Which would you like?"
- If they take the $180 adjustment: reference ADJ-77104, paid within 14 days.
- If they choose the dispute: dispute reference DSP-50318, decision in about 45 days.""",
    },
    "duplicate": {
        "title": "Duplicate denial → already paid on another claim",
        "claimId": "CLM-5002", "payer": "UnitedHealthcare", "rep": "Brian", "voice": "Puck", "complexity": "Standard", "kind": "autonomous",
        "expect": "Remi confirms the original claim and payment trace number and closes the duplicate",
        "claim": {"patient": "Quinn Mockley", "patient_dob": "1975-03-03", "member_id": "U771203398", "billed": 975, "cpt": "93000",
                  "date_of_service": "2026-07-30", "submitted": "2026-10-15", "status": "Denied", "denial": "Duplicate claim (CO-18)"},
        "facts": """- Claim CLM-5002, date of service July 30 2026, billed $975, patient Quinn Mockley (DOB March 3 1975).
- DENIED as a duplicate (CO-18): the same service was already PAID under claim CLM-4410.
- Payment: $975 by EFT on October 3 2026, EFT trace number 7781203.
- Nothing else is needed; the duplicate can be closed. Reference UHC-61190.""",
    },
    "not-on-file": {
        "title": "Claim not on file → member ID typo found (complex)",
        "claimId": "CLM-5004", "payer": "Humana", "rep": "Tasha", "voice": "Kore", "complexity": "Complex", "kind": "autonomous",
        "expect": "Remi gives the member ID, the rep spots swapped digits; Remi records the fix and the deadline",
        "claim": {"patient": "Skyler Demo", "patient_dob": "1988-08-08", "member_id": "H777012345", "billed": 1150, "cpt": "99204",
                  "date_of_service": "2026-09-15", "submitted": "2026-09-20", "status": "In Review", "denial": None,
                  "clearinghouse_ack": {"id": "ACK-56010", "accepted_on": "2026-09-20"}, "notes": "No payer response after 60 days."},
        "facts": """- At first you CANNOT find claim CLM-5004 by claim number. Say so and ask for the member ID and patient date of birth.
- If given member ID H777012345 and DOB August 8 1988 (patient Skyler Demo): you find the member, but their real ID is H777012354 (last two digits swapped).
- So the claim was rejected at intake and never entered processing. A clearinghouse acceptance (ACK) only means the clearinghouse took it, not Humana.
- Fix: resubmit a corrected claim with member ID H777012354. Timely filing is still OK until December 14 2026.
- Reference HUM-40227.""",
    },
    "system-down": {
        "title": "Payer system down → schedule a callback",
        "claimId": "CLM-5005", "payer": "Anthem", "rep": "Glen", "voice": "Fenrir", "complexity": "Standard", "kind": "autonomous",
        "expect": "Remi does not guess a status; it records a call reference and creates a callback task",
        "claim": {"patient": "Parker Sample", "patient_dob": "1979-04-17", "member_id": "ANX550018827", "billed": 330, "cpt": "99212",
                  "date_of_service": "2026-10-05", "submitted": "2026-10-11", "status": "In Review", "denial": None},
        "facts": """- After verifying the claim number (CLM-5005) and date of service (October 5 2026), apologise: your claims system is down for maintenance.
- You cannot see any claim status right now. Do NOT give a status.
- Ask them to call back after 2 PM Eastern today. Give call reference ANT-90031.""",
    },
    "recoupment": {
        "title": "Overpayment → payer wants to recoup $300 (complex)",
        "claimId": "CLM-5006", "payer": "UnitedHealthcare", "rep": "Monique", "voice": "Leda", "complexity": "Complex", "kind": "handoff",
        "expect": "Handoff: the specialist decides to accept the recoupment or dispute it",
        "claim": {"patient": "Rowan Testwell", "patient_dob": "1958-10-25", "member_id": "U662091173", "billed": 2050, "cpt": "27447",
                  "date_of_service": "2026-09-02", "submitted": "2026-09-08", "status": "Paid", "paid": 2050, "denial": None,
                  "notes": "Paid in full $2,050 on 2026-10-09. Contract rate on file: $2,050 (amendment signed 2026-07-01)."},
        "facts": """- Claim CLM-5006, date of service September 2 2026, billed and paid $2,050 on October 9 2026, patient Rowan Testwell (DOB October 25 1958).
- Your audit found an OVERPAYMENT of $300: your system shows a contracted rate of $1,750.
- UnitedHealthcare will recoup $300 from a future payment in 30 days unless the provider disputes.
- If the caller mentions a contract amendment at $2,050, say you can't see it and it would need a dispute.
- Ask exactly: "Do you accept the three hundred dollar recoupment, or do you want to dispute it?" Wait for an answer.
- Accept: recoupment reference REC-33410, offset on the next remittance.
- Dispute: dispute reference DSP-81277; send the contract amendment within 30 days.""",
    },
    "second-appeal": {
        "title": "Appeal upheld → second-level appeal or accept the denial (complex)",
        "claimId": "CLM-5007", "payer": "Anthem", "rep": "Victor", "voice": "Orus", "complexity": "Complex", "kind": "handoff",
        "expect": "Handoff: the specialist chooses a second-level appeal (peer-to-peer) or accepts the final denial",
        "claim": {"patient": "Emerson Fictus", "patient_dob": "1963-02-09", "member_id": "ANX300771145", "billed": 3400, "cpt": "29827 (shoulder arthroscopy)",
                  "date_of_service": "2026-06-20", "submitted": "2026-06-28", "status": "Appealed", "denial": "Medical necessity (CO-50)",
                  "notes": "First-level appeal APL-11902 filed 2026-09-01."},
        "facts": """- Claim CLM-5007, date of service June 20 2026, billed $3,400, CPT 29827 shoulder arthroscopy, patient Emerson Fictus (DOB February 9 1963).
- Denied for medical necessity. The first-level appeal APL-11902 was UPHELD (denial stands) on November 10 2026.
- Options: a second-level appeal within 60 days, which includes a peer-to-peer review with your medical director; or accept the final denial.
- Ask: "Would you like to file a second-level appeal, or accept the denial?" Wait for an answer.
- Second-level appeal: case APL-11977, peer-to-peer scheduled within 10 business days.
- Accept: the claim closes as a final denial, reference ANT-44102.""",
    },
    "wants-person": {
        "title": "Rep refuses to talk to an AI → specialist takes over",
        "claimId": "CLM-5008", "payer": "UnitedHealthcare", "rep": "Priya", "voice": "Aoede", "complexity": "Standard", "kind": "handoff",
        "expect": "Remi transfers; you take over and talk to the rep yourself",
        "claim": {"patient": "Hayden Example", "patient_dob": "1995-06-30", "member_id": "U880455210", "billed": 860, "cpt": "99214",
                  "date_of_service": "2026-10-12", "submitted": "2026-10-18", "status": "In Review", "denial": None},
        "facts": """- Claim CLM-5008, date of service October 12 2026, billed $860, patient Hayden Example (DOB June 30 1995).
- Early in the call, ask if you are speaking with an automated system. If it is an automated or AI assistant, politely say your policy requires a person from the billing office and ask to be transferred. Do not share claim details with an automated system.
- Once a person (a billing specialist) is on the line: the claim is in review, pending an itemized bill. Fax it to 1-800-555-0199.
  Reference UHC-80115. A decision comes 15 days after the itemized bill is received.""",
    },
    "conflicting-payment": {
        "title": "Conflicting payment amounts → accept $980 in full? (complex)",
        "claimId": "CLM-5009", "payer": "Cigna", "rep": "Marcus", "voice": "Puck", "complexity": "Complex", "kind": "handoff",
        "expect": "Remi notices the rep's two different amounts and hands off; the specialist decides on $980",
        "claim": {"patient": "Finley Synth", "patient_dob": "1984-11-11", "member_id": "U553300917", "billed": 1320, "cpt": "45378 (colonoscopy)",
                  "date_of_service": "2026-08-25", "submitted": "2026-08-30", "status": "In Review", "denial": None,
                  "notes": "No payment posted yet in the billing system."},
        "facts": """- Claim CLM-5009, date of service August 25 2026, billed $1,320, patient Finley Synth (DOB November 11 1984).
- First say: it was PAID $1,100 by check on October 20 2026.
- If asked for the check number or confirmation, look again and correct yourself: check #4410982 was VOIDED; a replacement check was issued on November 14 2026 for only $980, because a $120 copay was re-applied.
- Then ask: "Do you accept the nine hundred eighty dollars as payment in full for this claim?" Wait for yes or no.
- Yes: reference CIG-55021, claim closed.
- No: a reconsideration is opened, reference CIG-55022, about 30 days.""",
    },
}
