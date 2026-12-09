"""Reproducible experiment set, charts, and a lifecycle evidence timeline."""

from __future__ import annotations

import csv
import json
from dataclasses import replace
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from .config import SimulationConfig
from .simulation import FactorySimulation


ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / "results"
FIGURES = RESULTS / "figures"


def run_experiments(horizon: float = 1440.0, seed: int = 345) -> list[dict]:
    baseline = SimulationConfig(horizon_minutes=horizon, random_seed=seed)
    cases = [
        ("Low demand", replace(baseline, mean_interarrival_minutes=40)),
        ("Baseline", baseline),
        ("Higher demand", replace(baseline, mean_interarrival_minutes=6)),
        ("4 chargers", replace(baseline, charger_count=4)),
        ("4 test benches", replace(baseline, test_rows=2, test_columns=2)),
        ("Slower arm", replace(baseline, base_travel_minutes_per_unit=0.60)),
    ]
    rows = []
    baseline_result = None
    for label, config in cases:
        result = FactorySimulation(config).run()
        result.write(RESULTS / "runs" / label.lower().replace(" ", "_").replace("_", "_"))
        row = {"scenario": label, **result.metrics}
        rows.append(row)
        if label == "Baseline":
            baseline_result = result
    RESULTS.mkdir(exist_ok=True)
    with (RESULTS / "scenario_comparison.csv").open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    (RESULTS / "scenario_comparison.json").write_text(json.dumps(rows, indent=2), encoding="utf-8")
    _charts(rows)
    if baseline_result:
        _timeline(baseline_result)
    _layout(baseline)
    return rows


def _charts(rows: list[dict]) -> None:
    FIGURES.mkdir(parents=True, exist_ok=True)
    labels = [r["scenario"] for r in rows]
    colors = ["#68798A" if x != "Baseline" else "#D29D31" for x in labels]
    fig, axes = plt.subplots(1, 2, figsize=(12, 5.4), constrained_layout=True)
    axes[0].barh(labels, [r["throughput_devices_per_hour"] for r in rows], color=colors)
    axes[0].invert_yaxis()
    axes[0].set_xlabel("Devices tested per simulated hour")
    axes[0].set_title("Test throughput")
    axes[0].grid(axis="x", alpha=.2)
    for i, r in enumerate(rows):
        val = r["mean_waiting_minutes"]
        axes[1].barh(i, 0 if val is None else val, color=colors[i])
    axes[1].set_yticks(range(len(labels)), labels)
    axes[1].invert_yaxis()
    axes[1].set_xlabel("Mean wait per completed device (minutes)")
    axes[1].set_title("Waiting time")
    axes[1].grid(axis="x", alpha=.2)
    fig.suptitle("Demand and capacity change the flow through the facility", fontsize=15, weight="bold")
    fig.savefig(FIGURES / "throughput_and_waiting.png", dpi=180, bbox_inches="tight")
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(10.5, 5.4), constrained_layout=True)
    x = range(len(rows))
    width = .24
    for offset, key, name, color in [
        (-width, "arm_utilization", "Robot arm", "#244A66"),
        (0, "charger_utilization", "Charging ports", "#1F8A8A"),
        (width, "test_utilization", "Test benches", "#D29D31"),
    ]:
        ax.bar([i + offset for i in x], [r[key] * 100 for r in rows], width,
               label=name, color=color)
    ax.set_xticks(list(x), labels, rotation=20, ha="right")
    ax.set_ylabel("Busy / available time (%)")
    ax.set_ylim(0, 105)
    ax.set_title("Resource utilization over the 24-hour run")
    ax.legend(frameon=False, ncols=3, loc="upper center")
    ax.grid(axis="y", alpha=.2)
    fig.savefig(FIGURES / "resource_utilization.png", dpi=180, bbox_inches="tight")
    plt.close(fig)


def _timeline(result) -> None:
    completed = next((d for d in result.devices if d["complete_min"] is not None), None)
    if not completed:
        return
    device_id = completed["device_id"]
    events = [e for e in result.events if e["device_id"] == device_id]
    segments: list[tuple[str, float, float]] = []
    starts = {}
    for e in events:
        if e["event_type"] in {"charging_start", "testing_start"}:
            starts[e["event_type"]] = e["time_min"]
        elif e["event_type"] == "charging_complete" and "charging_start" in starts:
            segments.append(("Charging", starts.pop("charging_start"), e["time_min"]))
        elif e["event_type"] == "testing_complete" and "testing_start" in starts:
            segments.append(("Testing", starts.pop("testing_start"), e["time_min"]))
    labels = {"Charging": 2, "Testing": 1}
    fig, ax = plt.subplots(figsize=(11, 3.5), constrained_layout=True)
    color = {"Charging": "#1F8A8A", "Testing": "#D29D31"}
    for label, start, end in segments:
        ax.barh(labels[label], end - start, left=start, height=.48,
                color=color[label], label=label)
    ax.set_yticks([1, 2], ["Diagnostic test", "Charging"])
    ax.set_xlabel("Simulated time (minutes)")
    ax.set_title(f"Recorded service intervals for {device_id}")
    ax.grid(axis="x", alpha=.2)
    handles, names = ax.get_legend_handles_labels()
    unique = dict(zip(names, handles))
    ax.legend(unique.values(), unique.keys(), frameon=False)
    fig.savefig(FIGURES / "device_lifecycle_timeline.png", dpi=180, bbox_inches="tight")
    plt.close(fig)
    (RESULTS / "timeline_device.json").write_text(json.dumps({"device_id": device_id,
        "segments": [{"stage": stage, "start_min": start, "end_min": end}
                     for stage, start, end in segments]}, indent=2), encoding="utf-8")


def _layout(config: SimulationConfig) -> None:
    FIGURES.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(10, 5.6), constrained_layout=True)
    chargers = [(p.location.x, p.location.y, p.station_id) for p in
                FactorySimulation(config).chargers.ports]
    benches = [(b.location.x, b.location.y, b.station_id) for b in
               FactorySimulation(config).tests.benches]
    for x, y, name in chargers:
        ax.scatter(x, y, marker="s", s=110, color="#1F8A8A")
        ax.text(x, y + .22, name, ha="center", va="bottom", fontsize=7)
    for x, y, name in benches:
        ax.scatter(x, y, marker="s", s=110, color="#D29D31")
        ax.text(x, y + .22, name, ha="center", va="bottom", fontsize=7)
    fixed = [
        (config.idle_rack_x, config.idle_rack_y, "Idle rack", "#244A66"),
        (config.done_rack_x, config.done_rack_y, "Done rack / exit", "#68798A"),
    ]
    for x, y, label, color in fixed:
        ax.scatter(x, y, marker="D", s=130, color=color)
        ax.annotate(label, (x, y), xytext=(0, -22), textcoords="offset points", ha="center")
    ax.annotate("Single arm serves every transfer", xy=(6.5, 0.5), ha="center", color="#244A66")
    ax.set_xlabel("Facility x coordinate")
    ax.set_ylabel("Facility y coordinate")
    ax.set_title("Coordinate layout used for Manhattan travel-time calculations")
    ax.set_aspect("equal", adjustable="datalim")
    ax.grid(alpha=.18)
    ax.set_xticks(range(-1, 16))
    ax.set_yticks(range(-1, 8))
    fig.savefig(FIGURES / "factory_layout.png", dpi=180, bbox_inches="tight")
    plt.close(fig)


if __name__ == "__main__":
    experiment_rows = run_experiments()
    print(json.dumps(experiment_rows, indent=2))
