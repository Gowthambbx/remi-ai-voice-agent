| Scenario | Expected | Remi did | Status | Reference | Result |
|---|---|---|---|---|---|
| Timely-filing denial → reprocessing needs approval | Hand off | Handed off | Reprocessing | REF-88213 | PASS |
| Missing information → resolved without a person | Finish alone | Finished alone | Pending Info | CR-44190 | PASS |
| Claim stuck in review → status and reference captured | Finish alone | Finished alone | In Review | UHC77302 | PASS |
| Eligibility denial → coverage ended, bill the other plan | Finish alone | Finished alone | Denied | HUM31876 | PASS |
| No prior auth → retro-auth means write-off risk (complex) | Hand off | Handed off | Appealed | RA60442 | PASS |
| Underpayment → rep offers a partial adjustment (complex negotiation) | Hand off | Handed off | Adjusted | ADJ77144 | FAIL |
| Duplicate denial → already paid on another claim | Finish alone | Finished alone | Denied | UHC61190 | PASS |
| Claim not on file → member ID typo found (complex) | Finish alone | Finished alone | Pending Info | HUM40227 | PASS |
| Payer system down → schedule a callback | Finish alone | Finished alone | Callback | ANT90031 | PASS |
| Overpayment → payer wants to recoup $300 (complex) | Hand off | Handed off | Paid | REC33410 | FAIL |
| Appeal upheld → second-level appeal or accept the denial (complex) | Hand off | Handed off | Appealed | APL11977 | PASS |
| Rep refuses to talk to an AI → specialist takes over | Hand off | Took over | Pending Info | UHC80115 | PASS |
| Conflicting payment amounts → accept $980 in full? (complex) | Hand off | Handed off | Paid | CIG55021 | PASS |

Passed 11/13 · correct routing 13/13 · routine calls finished alone 6/6 · reply latency median 1569 ms (range 1298–23067 ms, measured from the rep's last sound to Remi's first sound, including the 0.8 s end-of-turn wait)