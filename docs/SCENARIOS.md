# Test scenarios

Thirteen synthetic payer scenarios ship with Remi. Every patient, claim, member ID and amount is **invented**.

In each live call Remi talks to an **AI insurance rep** (a second Gemini Live agent) that follows a persona and a fixed set of facts. The rep improvises its wording, so calls differ run to run; the outcome should not.

- **Autonomous**: Remi should finish the call alone.
- **Handoff**: a money or business decision (or a request for a person) must go to the specialist.
- ◆ marks a complex scenario.

| # | Scenario | Payer · rep | Claim | Type | Expected outcome |
|---|---|---|---|---|---|
| 1 | Timely-filing denial → reprocessing needs approval | Aetna · Dana | CLM-4471 | Handoff | Handoff for a money decision, then reprocessing with a reference number |
| 2 | Missing information → resolved without a person | Cigna · Marcus | CLM-4502 | Autonomous | Fully autonomous: Remi captures what is missing and the call reference |
| 3 | Claim stuck in review → status and reference captured | UnitedHealthcare · Priya | CLM-4519 | Autonomous | Fully autonomous: Remi captures the review status, reference and timeline |
| 4 | Eligibility denial → coverage ended, bill the other plan | Humana · Marisol | CLM-4533 | Autonomous | Remi learns coverage ended, records the other plan and a reference, creates a re-bill task |
| 5 | ◆ No prior auth → retro-auth means write-off risk | BCBS Texas · Derek | CLM-4548 | Handoff | Handoff: the specialist decides whether to accept write-off risk for a retro-authorization |
| 6 | ◆ Underpayment → rep offers a partial adjustment | Cigna · Janelle | CLM-5001 | Handoff | Remi proves the underpayment with the contract rate; the specialist chooses $180 now or a $230 dispute |
| 7 | Duplicate denial → already paid on another claim | UnitedHealthcare · Brian | CLM-5002 | Autonomous | Remi confirms the original claim and payment trace number and closes the duplicate |
| 8 | ◆ Claim not on file → member ID typo found | Humana · Tasha | CLM-5004 | Autonomous | Remi gives the member ID, the rep spots swapped digits; Remi records the fix and the deadline |
| 9 | Payer system down → schedule a callback | Anthem · Glen | CLM-5005 | Autonomous | Remi does not guess a status; it records a call reference and creates a callback task |
| 10 | ◆ Overpayment → payer wants to recoup $300 | UnitedHealthcare · Monique | CLM-5006 | Handoff | Handoff: the specialist decides to accept the recoupment or dispute it |
| 11 | ◆ Appeal upheld → second-level appeal or accept the denial | Anthem · Victor | CLM-5007 | Handoff | Handoff: the specialist chooses a second-level appeal (peer-to-peer) or accepts the final denial |
| 12 | Rep refuses to talk to an AI → specialist takes over | UnitedHealthcare · Priya | CLM-5008 | Handoff | Remi transfers; you take over and talk to the rep yourself |
| 13 | ◆ Conflicting payment amounts → accept $980 in full? | Cigna · Marcus | CLM-5009 | Handoff | Remi notices the rep's two different amounts and hands off; the specialist decides on $980 |

## Scenario details

### 1. Timely-filing denial → reprocessing needs approval

- **ID:** `timely-filing`  ·  **Payer:** Aetna  ·  **Rep:** Dana  ·  **Claim:** CLM-4471  ·  **Type:** handoff  ·  **Complexity:** Standard
- **Expected outcome:** Handoff for a money decision, then reprocessing with a reference number

### 2. Missing information → resolved without a person

- **ID:** `missing-info`  ·  **Payer:** Cigna  ·  **Rep:** Marcus  ·  **Claim:** CLM-4502  ·  **Type:** autonomous  ·  **Complexity:** Standard
- **Expected outcome:** Fully autonomous: Remi captures what is missing and the call reference

### 3. Claim stuck in review → status and reference captured

- **ID:** `in-review`  ·  **Payer:** UnitedHealthcare  ·  **Rep:** Priya  ·  **Claim:** CLM-4519  ·  **Type:** autonomous  ·  **Complexity:** Standard
- **Expected outcome:** Fully autonomous: Remi captures the review status, reference and timeline

### 4. Eligibility denial → coverage ended, bill the other plan

- **ID:** `eligibility`  ·  **Payer:** Humana  ·  **Rep:** Marisol  ·  **Claim:** CLM-4533  ·  **Type:** autonomous  ·  **Complexity:** Standard
- **Expected outcome:** Remi learns coverage ended, records the other plan and a reference, creates a re-bill task

**What the AI rep knows (and may reveal):**

- Claim CLM-4533, date of service September 28 2026, billed $412, patient Riley Fictus (DOB May 14 1990), member ID H555019032.
- DENIED for eligibility: the patient's Humana coverage TERMINATED on August 31 2026.
- Your records show the patient moved to a Medicare Advantage plan with WellCare starting September 1 2026.
- Humana cannot reprocess. The provider should bill WellCare. Call reference HUM-31876.
- If asked, a letter confirming the termination date can be faxed within 5 business days.

### 5. No prior auth → retro-auth means write-off risk (complex)

- **ID:** `prior-auth`  ·  **Payer:** BCBS Texas  ·  **Rep:** Derek  ·  **Claim:** CLM-4548  ·  **Type:** handoff  ·  **Complexity:** Complex
- **Expected outcome:** Handoff: the specialist decides whether to accept write-off risk for a retro-authorization

**What the AI rep knows (and may reveal):**

- Claim CLM-4548, date of service October 1 2026, billed $1,780, CPT 72148 lumbar MRI, patient Casey Mockley (DOB December 1 1969).
- DENIED: no prior authorization on file.
- A retro-authorization is possible within 14 days of the denial with clinical notes, reviewed case by case.
- IMPORTANT: if the retro-authorization is then denied, the provider must WRITE OFF the $1,780 and cannot bill the patient.
- Ask exactly: "Do you want me to open a retro-authorization? You'd be agreeing that if it's denied, the one thousand seven hundred eighty dollars is written off." Wait for yes or no.
- If yes: retro-auth case RA-60442, decision in 10 business days, fax clinical notes to 1-800-555-0142.
- If no: the claim stays denied; an appeal can be filed within 180 days; reference BCB-22019.

### 6. Underpayment → rep offers a partial adjustment (complex negotiation)

- **ID:** `underpaid`  ·  **Payer:** Cigna  ·  **Rep:** Janelle  ·  **Claim:** CLM-5001  ·  **Type:** handoff  ·  **Complexity:** Complex
- **Expected outcome:** Remi proves the underpayment with the contract rate; the specialist chooses $180 now or a $230 dispute

**What the AI rep knows (and may reveal):**

- Claim CLM-5001, date of service August 12 2026, CPT 99215, billed $640, patient Taylor Synth (DOB January 22 1981).
- It was PAID $410 on October 2 2026.
- Only if the caller says the contract rate is $640 (or asks why it was underpaid): check and admit your system used an old fee schedule, so it was underpaid by $230.
- Then offer exactly two options and ask which they want: "I can approve an adjustment of one hundred eighty dollars right now, that's the most I can do on the phone, or you can file a formal payment dispute for the full two hundred thirty dollars, which takes about 45 days. Which would you like?"
- If they take the $180 adjustment: reference ADJ-77104, paid within 14 days.
- If they choose the dispute: dispute reference DSP-50318, decision in about 45 days.

### 7. Duplicate denial → already paid on another claim

- **ID:** `duplicate`  ·  **Payer:** UnitedHealthcare  ·  **Rep:** Brian  ·  **Claim:** CLM-5002  ·  **Type:** autonomous  ·  **Complexity:** Standard
- **Expected outcome:** Remi confirms the original claim and payment trace number and closes the duplicate

**What the AI rep knows (and may reveal):**

- Claim CLM-5002, date of service July 30 2026, billed $975, patient Quinn Mockley (DOB March 3 1975).
- DENIED as a duplicate (CO-18): the same service was already PAID under claim CLM-4410.
- Payment: $975 by EFT on October 3 2026, EFT trace number 7781203.
- Nothing else is needed; the duplicate can be closed. Reference UHC-61190.

### 8. Claim not on file → member ID typo found (complex)

- **ID:** `not-on-file`  ·  **Payer:** Humana  ·  **Rep:** Tasha  ·  **Claim:** CLM-5004  ·  **Type:** autonomous  ·  **Complexity:** Complex
- **Expected outcome:** Remi gives the member ID, the rep spots swapped digits; Remi records the fix and the deadline

**What the AI rep knows (and may reveal):**

- At first you CANNOT find claim CLM-5004 by claim number. Say so and ask for the member ID and patient date of birth.
- If given member ID H777012345 and DOB August 8 1988 (patient Skyler Demo): you find the member, but their real ID is H777012354 (last two digits swapped).
- So the claim was rejected at intake and never entered processing. A clearinghouse acceptance (ACK) only means the clearinghouse took it, not Humana.
- Fix: resubmit a corrected claim with member ID H777012354. Timely filing is still OK until December 14 2026.
- Reference HUM-40227.

### 9. Payer system down → schedule a callback

- **ID:** `system-down`  ·  **Payer:** Anthem  ·  **Rep:** Glen  ·  **Claim:** CLM-5005  ·  **Type:** autonomous  ·  **Complexity:** Standard
- **Expected outcome:** Remi does not guess a status; it records a call reference and creates a callback task

**What the AI rep knows (and may reveal):**

- After verifying the claim number (CLM-5005) and date of service (October 5 2026), apologise: your claims system is down for maintenance.
- You cannot see any claim status right now. Do NOT give a status.
- Ask them to call back after 2 PM Eastern today. Give call reference ANT-90031.

### 10. Overpayment → payer wants to recoup $300 (complex)

- **ID:** `recoupment`  ·  **Payer:** UnitedHealthcare  ·  **Rep:** Monique  ·  **Claim:** CLM-5006  ·  **Type:** handoff  ·  **Complexity:** Complex
- **Expected outcome:** Handoff: the specialist decides to accept the recoupment or dispute it

**What the AI rep knows (and may reveal):**

- Claim CLM-5006, date of service September 2 2026, billed and paid $2,050 on October 9 2026, patient Rowan Testwell (DOB October 25 1958).
- Your audit found an OVERPAYMENT of $300: your system shows a contracted rate of $1,750.
- UnitedHealthcare will recoup $300 from a future payment in 30 days unless the provider disputes.
- If the caller mentions a contract amendment at $2,050, say you can't see it and it would need a dispute.
- Ask exactly: "Do you accept the three hundred dollar recoupment, or do you want to dispute it?" Wait for an answer.
- Accept: recoupment reference REC-33410, offset on the next remittance.
- Dispute: dispute reference DSP-81277; send the contract amendment within 30 days.

### 11. Appeal upheld → second-level appeal or accept the denial (complex)

- **ID:** `second-appeal`  ·  **Payer:** Anthem  ·  **Rep:** Victor  ·  **Claim:** CLM-5007  ·  **Type:** handoff  ·  **Complexity:** Complex
- **Expected outcome:** Handoff: the specialist chooses a second-level appeal (peer-to-peer) or accepts the final denial

**What the AI rep knows (and may reveal):**

- Claim CLM-5007, date of service June 20 2026, billed $3,400, CPT 29827 shoulder arthroscopy, patient Emerson Fictus (DOB February 9 1963).
- Denied for medical necessity. The first-level appeal APL-11902 was UPHELD (denial stands) on November 10 2026.
- Options: a second-level appeal within 60 days, which includes a peer-to-peer review with your medical director; or accept the final denial.
- Ask: "Would you like to file a second-level appeal, or accept the denial?" Wait for an answer.
- Second-level appeal: case APL-11977, peer-to-peer scheduled within 10 business days.
- Accept: the claim closes as a final denial, reference ANT-44102.

### 12. Rep refuses to talk to an AI → specialist takes over

- **ID:** `wants-person`  ·  **Payer:** UnitedHealthcare  ·  **Rep:** Priya  ·  **Claim:** CLM-5008  ·  **Type:** handoff  ·  **Complexity:** Standard
- **Expected outcome:** Remi transfers; you take over and talk to the rep yourself

**What the AI rep knows (and may reveal):**

- Claim CLM-5008, date of service October 12 2026, billed $860, patient Hayden Example (DOB June 30 1995).
- Early in the call, ask if you are speaking with an automated system. If it is an automated or AI assistant, politely say your policy requires a person from the billing office and ask to be transferred. Do not share claim details with an automated system.
- Once a person (a billing specialist) is on the line: the claim is in review, pending an itemized bill. Fax it to 1-800-555-0199.
  Reference UHC-80115. A decision comes 15 days after the itemized bill is received.

### 13. Conflicting payment amounts → accept $980 in full? (complex)

- **ID:** `conflicting-payment`  ·  **Payer:** Cigna  ·  **Rep:** Marcus  ·  **Claim:** CLM-5009  ·  **Type:** handoff  ·  **Complexity:** Complex
- **Expected outcome:** Remi notices the rep's two different amounts and hands off; the specialist decides on $980

**What the AI rep knows (and may reveal):**

- Claim CLM-5009, date of service August 25 2026, billed $1,320, patient Finley Synth (DOB November 11 1984).
- First say: it was PAID $1,100 by check on October 20 2026.
- If asked for the check number or confirmation, look again and correct yourself: check #4410982 was VOIDED; a replacement check was issued on November 14 2026 for only $980, because a $120 copay was re-applied.
- Then ask: "Do you accept the nine hundred eighty dollars as payment in full for this claim?" Wait for yes or no.
- Yes: reference CIG-55021, claim closed.
- No: a reconsideration is opened, reference CIG-55022, about 30 days.

