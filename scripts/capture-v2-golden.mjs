// Captures the contract v2 golden fixture (test/fixtures/v2-golden.json) from
// THIS module's own code. Unlike the v1 and engine goldens (captured from the
// apps), v2 is new: the fixture pins its behaviour so any later change is a
// visible diff. test/voice-contract-v2.test.ts checks the properties the
// fixture must hold (presets byte-identical to today, the fixed sentences,
// admin keys kept), so the fixture is not only self-referential.
//
//   npx tsx scripts/capture-v2-golden.mjs > test/fixtures/v2-golden.json
//
// Mock data only: this repository is public.
import { v2GoldenCases } from "../test/v2-golden-cases.ts";

process.stdout.write(JSON.stringify(v2GoldenCases(), null, 2) + "\n");
