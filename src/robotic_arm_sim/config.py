"""Validated simulation configuration and facility coordinates."""

from dataclasses import dataclass


@dataclass(frozen=True)
class SimulationConfig:
    horizon_minutes: float = 480.0
    charger_count: int = 24
    test_rows: int = 4
    test_columns: int = 5
    mean_interarrival_minutes: float = 15.0
    arrival_distribution: str = "exponential"
    mean_charge_minutes: float = 30.0
    mean_test_minutes: float = 20.0
    base_travel_minutes_per_unit: float = 0.25
    pickup_minutes: float = 0.0
    placement_minutes: float = 0.0
    charger_origin_x: int = 0
    charger_origin_y: int = 2
    test_origin_x: int = 8
    test_origin_y: int = 2
    idle_rack_x: int = 0
    idle_rack_y: int = 0
    done_rack_x: int = 14
    done_rack_y: int = 0
    completion_mode: str = "done_rack"
    random_seed: int = 345

    def __post_init__(self) -> None:
        positive = {
            "horizon_minutes": self.horizon_minutes,
            "mean_interarrival_minutes": self.mean_interarrival_minutes,
            "mean_charge_minutes": self.mean_charge_minutes,
            "mean_test_minutes": self.mean_test_minutes,
            "base_travel_minutes_per_unit": self.base_travel_minutes_per_unit,
        }
        if any(value <= 0 for value in positive.values()):
            raise ValueError(f"These values must be positive: {positive}")
        if self.charger_count < 1 or self.test_rows < 1 or self.test_columns < 1:
            raise ValueError("At least one charger and one test bench are required")
        if self.pickup_minutes < 0 or self.placement_minutes < 0:
            raise ValueError("Pickup and placement durations cannot be negative")
        if self.completion_mode not in {"done_rack", "remove"}:
            raise ValueError("completion_mode must be 'done_rack' or 'remove'")
        if self.arrival_distribution not in {"exponential", "deterministic"}:
            raise ValueError("arrival_distribution must be 'exponential' or 'deterministic'")

    @property
    def test_capacity(self) -> int:
        return self.test_rows * self.test_columns
