"""SimPy model, controller workflow, and performance summary."""

from __future__ import annotations

import json
import random
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Generator

import simpy

from .config import SimulationConfig
from .events import EventLogger
from .model import Arm, ChargingBay, Device, Location, Station, TestGrid
from .states import DeviceState


@dataclass
class SimulationResult:
    config: dict[str, Any]
    metrics: dict[str, Any]
    devices: list[dict[str, Any]]
    events: list[dict[str, Any]]

    def write(self, directory: str | Path) -> None:
        out = Path(directory)
        out.mkdir(parents=True, exist_ok=True)
        (out / "metrics.json").write_text(json.dumps({"config": self.config,
                                                       "metrics": self.metrics}, indent=2),
                                          encoding="utf-8")
        (out / "devices.json").write_text(json.dumps(self.devices, indent=2), encoding="utf-8")
        logger = EventLogger()
        logger.records = self.events
        logger.to_csv(out / "events.csv")


class Controller:
    """Assigns resources, schedules transfers, and enforces the device workflow."""

    def __init__(self, env: simpy.Environment, config: SimulationConfig,
                 chargers: ChargingBay, tests: TestGrid, arm: Arm,
                 logger: EventLogger, rng: random.Random) -> None:
        self.env, self.config, self.chargers, self.tests = env, config, chargers, tests
        self.arm, self.logger, self.rng = arm, logger, rng
        self.idle_rack = Location("Idle Rack", config.idle_rack_x, config.idle_rack_y)
        self.done_rack = Location("Done Rack", config.done_rack_x, config.done_rack_y)
        self.exit = Location("Exit", config.done_rack_x, config.done_rack_y)
        self.devices: list[Device] = []
        self.charged_count = 0
        self.tested_count = 0

    def _transition(self, device: Device, state: DeviceState, event: str | None = None) -> None:
        device.state = state
        self.logger.log(self.env.now, event or "device_state", device_id=device.device_id,
                        source=str(device.location), device_state=state.value)

    def process_device(self, device: Device) -> Generator[simpy.Event, object, None]:
        self.logger.log(self.env.now, "arrival", device_id=device.device_id,
                        destination=self.idle_rack.name, device_state=device.state.value)
        self._transition(device, DeviceState.WAITING_FOR_CHARGER)
        charger: Station = yield from self.chargers.reserve(device)
        self._transition(device, DeviceState.TO_CHARGER)
        yield self.env.process(self.arm.transfer(device, self.idle_rack, charger))
        device.charge_started_at = self.env.now
        self._transition(device, DeviceState.CHARGING, "charging_start")
        charge_duration = self.rng.expovariate(1 / self.config.mean_charge_minutes)
        self.logger.log(self.env.now, "charging_duration_sampled", device_id=device.device_id,
                        station_id=charger.station_id, device_state=device.state.value,
                        duration_min=charge_duration)
        yield self.env.timeout(charge_duration)
        device.charge_completed_at = self.env.now
        self.charged_count += 1
        self._transition(device, DeviceState.CHARGED, "charging_complete")

        self._transition(device, DeviceState.WAITING_FOR_TEST)
        bench: Station = yield from self.tests.reserve(device)
        self._transition(device, DeviceState.TO_TEST)
        if device.charge_completed_at is None:
            raise RuntimeError("Safety rule violated: uncharged device requested testing")
        yield self.env.process(self.arm.transfer(device, charger, bench))
        device.test_started_at = self.env.now
        self._transition(device, DeviceState.TESTING, "testing_start")
        test_duration = self.rng.expovariate(1 / self.config.mean_test_minutes)
        self.logger.log(self.env.now, "testing_duration_sampled", device_id=device.device_id,
                        station_id=bench.station_id, device_state=device.state.value,
                        duration_min=test_duration)
        yield self.env.timeout(test_duration)
        device.test_completed_at = self.env.now
        self.tested_count += 1
        self._transition(device, DeviceState.TESTED, "testing_complete")

        target = self.done_rack if self.config.completion_mode == "done_rack" else self.exit
        yield self.env.process(self.arm.transfer(device, bench, target))
        device.completed_at = self.env.now
        self._transition(device, DeviceState.COMPLETED, "device_completed")


class FactorySimulation:
    """Builds and runs the model; results are reproducible for a fixed seed."""

    def __init__(self, config: SimulationConfig) -> None:
        self.config = config
        self.env = simpy.Environment()
        # Separate streams keep arrivals independent from service and travel draws.
        self.arrival_rng = random.Random(config.random_seed)
        self.service_rng = random.Random(config.random_seed + 1)
        self.travel_rng = random.Random(config.random_seed + 2)
        self.logger = EventLogger()
        self.chargers = ChargingBay(self.env, config.charger_count,
                                    (config.charger_origin_x, config.charger_origin_y), self.logger)
        self.tests = TestGrid(self.env, config.test_rows, config.test_columns,
                              (config.test_origin_x, config.test_origin_y), self.logger)
        self.arm = Arm(self.env, config, self.logger, self.travel_rng)
        self.controller = Controller(self.env, config, self.chargers, self.tests,
                                     self.arm, self.logger, self.service_rng)

    def _arrivals(self) -> Generator[simpy.Event, object, None]:
        index = 0
        while True:
            if self.config.arrival_distribution == "exponential":
                delay = self.arrival_rng.expovariate(1 / self.config.mean_interarrival_minutes)
            else:
                delay = self.config.mean_interarrival_minutes
            yield self.env.timeout(delay)
            if self.env.now >= self.config.horizon_minutes:
                return
            index += 1
            device = Device(f"D{index:04d}", self.env.now, self.controller.idle_rack)
            self.controller.devices.append(device)
            self.env.process(self.controller.process_device(device))

    def run(self) -> SimulationResult:
        self.env.process(self._arrivals())
        self.env.run(until=self.config.horizon_minutes)
        return self._result()

    def _result(self) -> SimulationResult:
        devices = self.controller.devices
        completed = [d for d in devices if d.completed_at is not None]
        tested = [d for d in devices if d.test_completed_at is not None]
        horizon = self.config.horizon_minutes
        metrics: dict[str, Any] = {
            "horizon_minutes": horizon,
            "arrived": len(devices),
            "fully_charged": self.controller.charged_count,
            "successfully_tested": self.controller.tested_count,
            "completed": len(completed),
            "remaining_at_horizon": len(devices) - len(completed),
            "throughput_devices_per_hour": self.controller.tested_count / horizon * 60,
            "mean_turnaround_minutes": _mean([d.turnaround_minutes for d in completed]),
            "mean_waiting_minutes": _mean([d.waiting_minutes for d in completed]),
            "mean_arm_wait_minutes": _mean([d.arm_waiting_minutes for d in devices]),
            "arm_busy_minutes": self.arm.busy_minutes,
            "arm_utilization": min(1.0, self.arm.busy_minutes / horizon),
            "charger_busy_minutes_total": self.chargers.busy_minutes,
            "charger_utilization": min(1.0, self.chargers.busy_minutes /
                                       (horizon * self.config.charger_count)),
            "test_busy_minutes_total": self.tests.busy_minutes,
            "test_utilization": min(1.0, self.tests.busy_minutes /
                                    (horizon * self.config.test_capacity)),
            "mean_charging_minutes": _mean([
                d.charge_completed_at - d.charge_started_at for d in devices
                if d.charge_started_at is not None and d.charge_completed_at is not None]),
            "mean_testing_minutes": _mean([
                d.test_completed_at - d.test_started_at for d in tested
                if d.test_started_at is not None and d.test_completed_at is not None]),
            "max_arm_queue": self.arm.max_queue,
            "max_charger_queue": self.chargers.max_queue,
            "max_test_queue": self.tests.max_queue,
        }
        device_rows = [{
            "device_id": d.device_id, "state": d.state.value,
            "arrival_min": round(d.arrival_time, 4),
            "charge_start_min": _rounded(d.charge_started_at),
            "charge_complete_min": _rounded(d.charge_completed_at),
            "test_start_min": _rounded(d.test_started_at),
            "test_complete_min": _rounded(d.test_completed_at),
            "complete_min": _rounded(d.completed_at),
            "turnaround_min": _rounded(d.turnaround_minutes),
            "waiting_min": round(d.waiting_minutes, 4),
        } for d in devices]
        return SimulationResult(asdict(self.config), metrics, device_rows, self.logger.records)


def _mean(values: list[float | None]) -> float | None:
    clean = [float(value) for value in values if value is not None]
    return round(sum(clean) / len(clean), 4) if clean else None


def _rounded(value: float | None) -> float | None:
    return None if value is None else round(value, 4)
