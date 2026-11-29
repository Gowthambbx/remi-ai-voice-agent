import * as m from "../web/src/data/mock.ts";
import { writeFileSync } from "node:fs";
const out = { claims: m.CLAIMS, calls: m.CALLS, playbooks: m.PLAYBOOKS };
writeFileSync(new URL("./seed.json", import.meta.url), JSON.stringify(out, null, 1));
console.log("claims", m.CLAIMS.length, "calls", m.CALLS.length, "playbooks", m.PLAYBOOKS.length);
