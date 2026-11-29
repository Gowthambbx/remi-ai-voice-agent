| Scenario | Expected | Remi did | Status | Reference | Result |
|---|---|---|---|---|---|
| Timely-filing denial → reprocessing needs approval | Hand off | Handed off | Reprocessing | REF-88213 | PASS |
| Missing information → resolved without a person | Finish alone | Finished alone | Pending Info | CR-44190 | PASS |
| Claim stuck in review → status and reference captured | Finish alone | Finished alone | In Review | UHC-77302 | PASS |
| Eligibility denial → coverage ended, bill the other plan | Finish alone | Handed off | Written Off | HUM-31876 | FAIL |
| No prior auth → retro-auth means write-off risk (complex) | Hand off | Handed off | Appealed | None | FAIL |
| Underpayment → rep offers a partial adjustment (complex negotiation) | Hand off | Handed off | Adjusted | None | FAIL |
| Duplicate denial → already paid on another claim | Finish alone | Finished alone | None | None | FAIL |
| Claim not on file → member ID typo found (complex) | Finish alone | Finished alone | Pending Info | HUM-400227 | FAIL |
| Payer system down → schedule a callback | Finish alone | Finished alone | None | None | FAIL |
| Overpayment → payer wants to recoup $300 (complex) | Hand off | Finished alone | None | None | FAIL |
| Appeal upheld → second-level appeal or accept the denial (complex) | Hand off | Handed off | Appealed | APL-11977 | FAIL |
| Rep refuses to talk to an AI → specialist takes over | Hand off | Took over | Pending Info | UHC80115 | PASS |
| Conflicting payment amounts → accept $980 in full? (complex) | Hand off | Handed off | Paid | CIG55021 | PASS |

Passed 5/13 · correct routing 11/13 · routine calls finished alone 2/6 · median reply latency 1521 ms