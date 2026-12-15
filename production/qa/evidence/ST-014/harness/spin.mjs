#!/usr/bin/env node
// ST-014 load generator: pure-CPU busy loop. Spawned via `nice -n 10` by
// run-measurements.mjs / soak-estimator-probe.ts; kill the process group to stop.
// The sqrt accumulation prevents the loop from being optimized away.
let x = 1.000001;
for (;;) {
  x += Math.sqrt(x % 97.31) * 1.0000001;
  if (x > 1e15) x = 1.000001;
}
