# Robotic Arm Digital Twin

SSW 345 Modeling and Simulation, Milestone 2. This repository contains a runnable Python/SimPy model of an electronics line where one robotic arm moves devices from an idle rack to charging and testing stations, then to a done rack or exit.

The simulation is a software model. It does not connect to or control physical hardware. The baseline starts with 24 charging ports, 20 benches arranged as a 4-by-5 grid, one arm, exponential charging with a 30-minute mean, and exponential testing with a 20-minute mean. The default horizon is 480 simulated minutes. Defaults that the professor did not specify are identified in [ASSUMPTIONS.md](docs/ASSUMPTIONS.md).

## Install on Windows

From this repository folder, use PowerShell:

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -e ".[analysis,test]"
```

If PowerShell blocks activation, use the interpreter directly:

```powershell
.venv\Scripts\python.exe -m pip install -e ".[analysis,test]"
```

## Run the simulation

```powershell
python -m robotic_arm_sim
```

The default command runs for 480 simulated minutes and writes `results/run/events.csv`, `metrics.json`, and `devices.json`.

Override the key inputs from the command line:

```powershell
python -m robotic_arm_sim --horizon 1440 --chargers 24 --test-rows 4 --test-columns 5 --mean-interarrival 15 --arrival-distribution exponential --mean-charge 30 --mean-test 20 --travel-rate 0.25 --seed 345 --output results/demo
```

You can also provide a JSON config file:

```powershell
python -m robotic_arm_sim --config references/baseline_config.json --output results/demo
```

Supported config keys are fields in `SimulationConfig` in `src/robotic_arm_sim/config.py`. Times are minutes. Arrival behavior can be `exponential` (Poisson arrivals) or `deterministic` (fixed spacing at the configured mean). Completion behavior can be `done_rack` or `remove`.

## Run verification and experiments

```powershell
python -m pytest -p no:cacheprovider
python -m robotic_arm_sim.experiments
```

The experiment runner executes the six documented 24-hour scenarios and writes the actual metrics, device records, event CSVs, and figures under `results/`. Graphviz is needed only to rerender the editable DOT diagrams:

```powershell
python diagrams/render_diagrams.py
```

## Main outputs

- `results/runs/`: event, metric, and device records for each experiment.
- `results/scenario_comparison.csv` and `.json`: cross-scenario metrics.
- `results/figures/`: facility layout, utilization, throughput/waiting, and device timeline charts.
- `diagrams/`: editable Graphviz `.dot` sources and rendered PNG/SVG diagrams.
- `presentation/Milestone_2_Presentation_HaileySlack.pptx`: editable presentation with speaker notes.
- `submission/`: Canvas-ready PowerPoint and source ZIP.
- `docs/`: student explanation, presentation guide, assumptions, and verification/traceability reports.

## Repository map

```text
src/robotic_arm_sim/   SimPy model, CLI, metrics, experiment runner
tests/                 Automated requirement checks
diagrams/              Editable DOT diagrams and render script
references/            Assignment and Milestone 1 source notes
results/               Reproducible run evidence and charts
presentation/          PPTX builder and final deck
submission/            PowerPoint and source code archive for Canvas
docs/                  Project and student guides
```

## Recording demonstration

From the activated virtual environment, run `python -m robotic_arm_sim --horizon 480 --seed 345 --output results/recording_demo`. Show the JSON summary, then open `results/recording_demo/events.csv` and point to arrival, arm movement, charging, testing, and completion events. The independent recording is not included in this repository and must be created by the student.

## Known limits

The model abstracts away collisions, device failures, charging state of charge, test failures/rework, maintenance, and multiple robots. Pickup and placement times default to zero. Incomplete work at the simulation horizon remains in the system and is not included in the average turnaround for completed devices. Read [ASSUMPTIONS.md](docs/ASSUMPTIONS.md) and [VERIFICATION_REPORT.md](docs/VERIFICATION_REPORT.md) before interpreting the results.
