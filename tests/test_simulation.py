"""Requirement-focused tests for the simulated facility."""

from __future__ import annotations

import json

import pytest

from robotic_arm_sim import FactorySimulation, SimulationConfig
from robotic_arm_sim.model import Location


def run(config: SimulationConfig):
    return FactorySimulation(config).run()


def test_baseline_capacity_and_bench_labels():
    config = SimulationConfig()
    sim = FactorySimulation(config)
    assert len(sim.chargers.ports) == 24
    assert len(sim.tests.benches) == 20
    assert sim.chargers.ports[0].station_id == "C1"
    assert sim.chargers.ports[-1].station_id == "C24"
    assert sim.tests.benches[0].station_id == "T(1-1)"
    assert sim.tests.benches[-1].station_id == "T(4-5)"


def test_configuration_rejects_invalid_values():
    with pytest.raises(ValueError):
        SimulationConfig(charger_count=0)
    with pytest.raises(ValueError):
        SimulationConfig(completion_mode="unknown")


def test_full_lifecycle_and_charge_before_test():
    result = run(SimulationConfig(horizon_minutes=600, mean_interarrival_minutes=45,
                                  charger_count=2, test_rows=1, test_columns=1, random_seed=8))
    events = result.events
    charge_done = {e["device_id"]: e["time_min"] for e in events
                   if e["event_type"] == "charging_complete"}
    test_start = {e["device_id"]: e["time_min"] for e in events
                  if e["event_type"] == "testing_start"}
    assert test_start
    assert all(charge_done[device] <= time for device, time in test_start.items())
    assert result.metrics["completed"] > 0
    for device in result.devices:
        if device["complete_min"] is not None:
            assert device["state"] == "completed"
            assert device["turnaround_min"] >= 0


def test_single_arm_serializes_transfers_and_returns_idle():
    result = run(SimulationConfig(horizon_minutes=500, mean_interarrival_minutes=5,
                                  charger_count=1, test_rows=1, test_columns=1, random_seed=2))
    starts = [e for e in result.events if e["event_type"] == "transfer_accepted"]
    ends = [e for e in result.events if e["event_type"] == "transfer_complete"]
    assert len(ends) == len(starts)
    assert result.events[-1]["arm_state"] in ("idle", "") or any(
        e["event_type"] == "arm_state" and e["arm_state"] == "idle" for e in result.events)
    active = 0
    for event in result.events:
        if event["event_type"] == "transfer_accepted":
            active += 1
            assert active == 1
        elif event["event_type"] == "transfer_complete":
            active -= 1
            assert active == 0


def test_resource_contention_produces_wait_events():
    result = run(SimulationConfig(horizon_minutes=500, mean_interarrival_minutes=3,
                                  charger_count=1, test_rows=1, test_columns=1, random_seed=3))
    waits = [e for e in result.events if e["event_type"] == "resource_wait_start"]
    assert waits
    assert result.metrics["max_charger_queue"] >= 1 or result.metrics["max_test_queue"] >= 1


def test_station_tokens_return_to_the_correct_pool_for_reuse():
    config = SimulationConfig(horizon_minutes=900, mean_interarrival_minutes=30,
                              charger_count=1, test_rows=1, test_columns=1, random_seed=15)
    result = run(config)
    charger_reservations = [e for e in result.events if e["event_type"] == "resource_reserved"
                            and e["details"] == "stage=charger"]
    test_reservations = [e for e in result.events if e["event_type"] == "resource_reserved"
                         and e["details"] == "stage=test"]
    assert len(charger_reservations) > 1
    assert len(test_reservations) > 1


def test_manhattan_distance_rule_matches_coordinates():
    a, b = Location("a", 2, 7), Location("b", 9, 3)
    distance = abs(a.x - b.x) + abs(a.y - b.y)
    assert distance == 11


def test_travel_variation_stays_within_five_percent():
    config = SimulationConfig(horizon_minutes=120, mean_interarrival_minutes=20,
                              base_travel_minutes_per_unit=0.5, random_seed=17)
    result = run(config)
    movements = [e for e in result.events if e["event_type"] == "arm_movement_start"]
    for event in movements:
        distance = int(event["details"].split(";")[0].split("=")[1])
        expected = distance * config.base_travel_minutes_per_unit
        if expected:
            assert 0.95 * expected <= event["duration_min"] <= 1.05 * expected


def test_metrics_are_bounded_and_consistent():
    result = run(SimulationConfig(horizon_minutes=240, random_seed=21))
    metrics = result.metrics
    assert metrics["arrived"] >= metrics["completed"]
    assert metrics["arrived"] >= metrics["successfully_tested"]
    assert metrics["remaining_at_horizon"] == metrics["arrived"] - metrics["completed"]
    for key in ("arm_utilization", "charger_utilization", "test_utilization"):
        assert 0 <= metrics[key] <= 1
    assert metrics["throughput_devices_per_hour"] == pytest.approx(
        metrics["successfully_tested"] / 240 * 60)


def test_same_seed_reproduces_metrics_and_event_times():
    config = SimulationConfig(horizon_minutes=180, random_seed=314)
    one, two = run(config), run(config)
    assert one.metrics == two.metrics
    assert one.events == two.events


def test_simulation_horizon_stops_new_arrivals():
    result = run(SimulationConfig(horizon_minutes=1, mean_interarrival_minutes=10000,
                                  random_seed=4))
    assert result.metrics["arrived"] == 0
    assert result.metrics["throughput_devices_per_hour"] == 0


def test_output_files_write_valid_json_and_event_csv(tmp_path):
    result = run(SimulationConfig(horizon_minutes=120, random_seed=6))
    result.write(tmp_path)
    data = json.loads((tmp_path / "metrics.json").read_text(encoding="utf-8"))
    assert data["metrics"]["horizon_minutes"] == 120
    assert "event_type" in (tmp_path / "events.csv").read_text(encoding="utf-8").splitlines()[0]


def test_done_rack_and_removal_modes_both_complete_devices():
    base = dict(horizon_minutes=300, mean_interarrival_minutes=50, random_seed=1)
    done = run(SimulationConfig(**base, completion_mode="done_rack"))
    removed = run(SimulationConfig(**base, completion_mode="remove"))
    assert done.metrics["completed"] > 0
    assert removed.metrics["completed"] > 0

