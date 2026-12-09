"""Command line interface for the simulation."""

from __future__ import annotations

import argparse
import json
from dataclasses import fields
from pathlib import Path

from .config import SimulationConfig
from .simulation import FactorySimulation


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulate a robotic arm testing facility")
    parser.add_argument("--config", type=Path, help="Optional JSON file with config overrides")
    parser.add_argument("--output", type=Path, default=Path("results/run"))
    parser.add_argument("--horizon", type=float)
    parser.add_argument("--chargers", type=int)
    parser.add_argument("--test-rows", type=int)
    parser.add_argument("--test-columns", type=int)
    parser.add_argument("--mean-interarrival", type=float)
    parser.add_argument("--arrival-distribution", choices=["exponential", "deterministic"])
    parser.add_argument("--mean-charge", type=float)
    parser.add_argument("--mean-test", type=float)
    parser.add_argument("--travel-rate", type=float)
    parser.add_argument("--seed", type=int)
    parser.add_argument("--completion-mode", choices=["done_rack", "remove"])
    args = parser.parse_args()

    overrides = json.loads(args.config.read_text(encoding="utf-8")) if args.config else {}
    cli_names = {
        "horizon": "horizon_minutes", "chargers": "charger_count",
        "test_rows": "test_rows", "test_columns": "test_columns",
        "mean_interarrival": "mean_interarrival_minutes",
        "arrival_distribution": "arrival_distribution",
        "mean_charge": "mean_charge_minutes", "mean_test": "mean_test_minutes",
        "travel_rate": "base_travel_minutes_per_unit", "seed": "random_seed",
        "completion_mode": "completion_mode",
    }
    for source, target in cli_names.items():
        value = getattr(args, source)
        if value is not None:
            overrides[target] = value
    valid = {field.name for field in fields(SimulationConfig)}
    unknown = set(overrides) - valid
    if unknown:
        parser.error(f"Unknown config keys: {sorted(unknown)}")
    config = SimulationConfig(**overrides)
    result = FactorySimulation(config).run()
    result.write(args.output)
    print(json.dumps(result.metrics, indent=2))
    print(f"\nEvent log: {args.output / 'events.csv'}")
    print(f"Metrics:   {args.output / 'metrics.json'}")


if __name__ == "__main__":
    main()
