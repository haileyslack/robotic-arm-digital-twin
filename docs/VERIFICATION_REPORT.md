# Verification report

## Commands executed

Environment: Python 3.14.4, SimPy 4.1.2, pytest 9.1.1, matplotlib 3.11.2.

- `python -m pytest -p no:cacheprovider` with `PYTHONPATH=src`: **13 passed**.
- `python -m robotic_arm_sim.experiments`: completed six 24-hour scenario runs and wrote event logs, device records, comparison data, and figures.
- A separate 8-hour baseline CLI run completed and wrote `results/baseline/events.csv` and metrics.

## Verified behavior

- Baseline counts and labels: 24 ports and 20 benches with the required labels.
- A device's test-start time follows its charging-complete time.
- The arm resource serializes transfers, the arm returns to Idle after complete transfers, and movement variation stays within the 0.95-1.05 multiplier.
- Stations return to their shared pool only after pickup, allowing repeated use without early release or double allocation.
- Resource contention produces wait events.
- Fixed seed and configuration reproduce identical event times and metrics.
- Output JSON and CSV files are readable; metrics reconcile with arrivals/completion and the configured horizon.
- Done-rack and removal completion choices both finish devices.

## Experiment evidence (24-hour runs, seed 345)

These are single-run observations. Throughput counts devices whose testing completed during the horizon. Mean wait and turnaround use devices that completed the full lifecycle.

| Scenario | Arrivals | Tested | Completed | Tested/hour | Mean wait (min) | Arm utilization | Max arm queue |
|---|---:|---:|---:|---:|---:|---:|---:|
| Low demand, mean gap 40 min | 30 | 28 | 28 | 1.17 | 0.7 | 19.7% | 2 |
| Baseline, mean gap 15 min | 82 | 81 | 81 | 3.38 | 19.0 | 69.1% | 7 |
| High demand, mean gap 6 min | 241 | 105 | 100 | 4.38 | 401.4 | 95.7% | 32 |
| Four chargers | 82 | 80 | 80 | 3.33 | 21.9 | 66.7% | 5 |
| Four test benches | 82 | 81 | 81 | 3.38 | 13.6 | 62.9% | 5 |
| Slower arm, 0.60 min/unit | 82 | 44 | 33 | 1.83 | 404.0 | 90.4% | 32 |

The arrival count and result values are generated data, not professor-prescribed values. Exact full metrics and per-run evidence live in `results/scenario_comparison.csv`, `results/scenario_comparison.json`, and `results/runs/`.

## Defects found and corrected

The first integrated runs showed each station returning its free token to a private, unused store instead of its owning `ChargingBay` or `TestGrid` pool. As a result, each station could only be used once. The release callback now returns the token to the shared pool, and a regression test confirms a one-charger, one-bench line can reserve both stations repeatedly. The full suite passed after the correction.

An early test run also showed generator-cleanup warnings when SimPy stopped a transfer at the horizon while the arm carried a device. Cleanup now preserves that device as unfinished work and avoids incorrectly resetting an in-transit arm to Idle.

## Limitations and verification boundaries

Tests verify the software invariants represented above. They do not validate assumed travel times against a real robot, estimate confidence intervals, or model collisions, failures, rework, or maintenance. Slide layout is visually reviewed after the final deck is generated. The assignment recording remains unverified because the student must create it.
