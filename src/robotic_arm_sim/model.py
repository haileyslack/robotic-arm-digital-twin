"""Factory entities, finite-capacity stations, and the exclusive robot arm."""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Generator

import simpy

from .config import SimulationConfig
from .events import EventLogger
from .states import ArmState, DeviceState


@dataclass(frozen=True)
class Location:
    name: str
    x: int
    y: int

    def __str__(self) -> str:
        return self.name


class Device:
    """One electronic unit and its time-in-system and queue measurements."""

    def __init__(self, device_id: str, arrival_time: float, location: Location) -> None:
        self.device_id = device_id
        self.arrival_time = arrival_time
        self.location: Location | str = location
        self.state = DeviceState.ARRIVED
        self.charge_started_at: float | None = None
        self.charge_completed_at: float | None = None
        self.test_started_at: float | None = None
        self.test_completed_at: float | None = None
        self.completed_at: float | None = None
        self.waiting_minutes = 0.0
        self.arm_waiting_minutes = 0.0
        self.stage_wait: dict[str, float] = {"charger": 0.0, "test": 0.0}

    @property
    def turnaround_minutes(self) -> float | None:
        return None if self.completed_at is None else self.completed_at - self.arrival_time


class Station:
    """A one-device physical location with an explicit reservation token."""

    def __init__(self, env: simpy.Environment, station_id: str, location: Location,
                 logger: EventLogger) -> None:
        self.env = env
        self.station_id = station_id
        self.location = location
        self.logger = logger
        self._release_to = None
        self.reserved_by: str | None = None
        self.occupant: Device | None = None
        self.occupied_since: float | None = None
        self.busy_minutes = 0.0
        self.wait_count = 0
        self.max_queue = 0
        self.queue_length = 0

    def reserve(self, device: Device, stage: str) -> None:
        """Mark this station reserved after its owning pool returns its token."""
        if self.reserved_by is not None or self.occupant is not None:
            raise RuntimeError(f"{self.station_id} was offered while still in use")
        self.reserved_by = device.device_id
        self.logger.log(self.env.now, "resource_reserved", device_id=device.device_id,
                        station_id=self.station_id, destination=self.station_id,
                        device_state=device.state, details=f"stage={stage}")

    def place(self, device: Device) -> None:
        if self.reserved_by != device.device_id:
            raise RuntimeError(f"{self.station_id} is not reserved for {device.device_id}")
        if self.occupant is not None:
            raise RuntimeError(f"{self.station_id} is physically occupied")
        self.occupant = device
        self.occupied_since = self.env.now
        device.location = self.location
        self.logger.log(self.env.now, "device_placed", device_id=device.device_id,
                        destination=self.station_id, station_id=self.station_id,
                        device_state=device.state)

    def pick(self, device: Device) -> None:
        if self.occupant is not device:
            raise RuntimeError(f"{device.device_id} is not at {self.station_id}")
        self.occupant = None
        if self.occupied_since is None:
            raise RuntimeError(f"{self.station_id} occupancy clock is missing")
        self.busy_minutes += self.env.now - self.occupied_since
        self.occupied_since = None

    def release_reservation(self, device: Device) -> None:
        if self.reserved_by != device.device_id or self.occupant is not None:
            raise RuntimeError(f"Cannot release occupied or unreserved station {self.station_id}")
        self.reserved_by = None
        self.logger.log(self.env.now, "resource_released", device_id=device.device_id,
                        station_id=self.station_id, device_state=device.state)
        if self._release_to is None:
            raise RuntimeError(f"{self.station_id} has no owning resource pool")
        self._release_to(self)


class ChargingBay:
    """Collection of individually reservable charging ports C1, C2, ..."""

    def __init__(self, env: simpy.Environment, count: int, origin: tuple[int, int],
                 logger: EventLogger) -> None:
        self.ports = [
            Station(env, f"C{i + 1}",
                    Location(f"C{i + 1}", origin[0] + (i % 6), origin[1] + (i // 6)), logger)
            for i in range(count)
        ]
        self._free = simpy.Store(env, capacity=count)
        for port in self.ports:
            port._release_to = self._free.put
            self._free.put(port)

    def reserve(self, device: Device) -> Generator[simpy.Event, object, Station]:
        return (yield from self._reserve(device))

    def _reserve(self, device: Device) -> Generator[simpy.Event, object, Station]:
        started = self.ports[0].env.now
        queued = len(self._free.items) == 0
        env = self.ports[0].env
        if queued:
            self.ports[0].queue_length += 1
            self.ports[0].wait_count += 1
            for port in self.ports:
                port.max_queue = max(port.max_queue, self.ports[0].queue_length)
            self.ports[0].logger.log(env.now, "resource_wait_start", device_id=device.device_id,
                                     device_state=device.state, details="waiting_for=charger")
        port = yield self._free.get()
        waited = env.now - started
        if queued:
            self.ports[0].queue_length -= 1
            device.stage_wait["charger"] += waited
            device.waiting_minutes += waited
            self.ports[0].logger.log(env.now, "resource_wait_end", device_id=device.device_id,
                                     duration_min=waited, station_id=port.station_id,
                                     details="waited_for=charger")
        if port.reserved_by is not None or port.occupant is not None:
            raise RuntimeError(f"{port.station_id} was offered while still in use")
        port.reserve(device, "charger")
        return port

    @property
    def busy_minutes(self) -> float:
        return sum(port.busy_minutes for port in self.ports)

    @property
    def max_queue(self) -> int:
        return max((port.max_queue for port in self.ports), default=0)


class TestGrid:
    """Testing benches laid out by row and column, e.g. T(1-1) through T(4-5)."""

    def __init__(self, env: simpy.Environment, rows: int, columns: int,
                 origin: tuple[int, int], logger: EventLogger) -> None:
        self.benches = [
            Station(env, f"T({row + 1}-{column + 1})",
                    Location(f"T({row + 1}-{column + 1})", origin[0] + column,
                             origin[1] + row), logger)
            for row in range(rows) for column in range(columns)
        ]
        self._free = simpy.Store(env, capacity=len(self.benches))
        for bench in self.benches:
            bench._release_to = self._free.put
            self._free.put(bench)

    def reserve(self, device: Device) -> Generator[simpy.Event, object, Station]:
        started = self.benches[0].env.now
        queued = len(self._free.items) == 0
        env = self.benches[0].env
        logger = self.benches[0].logger
        if queued:
            self.benches[0].queue_length += 1
            self.benches[0].wait_count += 1
            for bench in self.benches:
                bench.max_queue = max(bench.max_queue, self.benches[0].queue_length)
            logger.log(env.now, "resource_wait_start", device_id=device.device_id,
                       device_state=device.state, details="waiting_for=test_bench")
        bench = yield self._free.get()
        waited = env.now - started
        if queued:
            self.benches[0].queue_length -= 1
            device.stage_wait["test"] += waited
            device.waiting_minutes += waited
            logger.log(env.now, "resource_wait_end", device_id=device.device_id,
                       station_id=bench.station_id, duration_min=waited,
                       details="waited_for=test_bench")
        if bench.reserved_by is not None or bench.occupant is not None:
            raise RuntimeError(f"{bench.station_id} was offered while still in use")
        bench.reserve(device, "test")
        return bench

    @property
    def busy_minutes(self) -> float:
        return sum(bench.busy_minutes for bench in self.benches)

    @property
    def max_queue(self) -> int:
        return max((bench.max_queue for bench in self.benches), default=0)


class Arm:
    """Single-capacity SimPy resource that carries one device per transfer."""

    def __init__(self, env: simpy.Environment, config: SimulationConfig,
                 logger: EventLogger, rng: random.Random) -> None:
        self.env = env
        self.config = config
        self.logger = logger
        self.rng = rng
        self.resource = simpy.Resource(env, capacity=1)
        self.position = Location("Idle Rack", config.idle_rack_x, config.idle_rack_y)
        self.state = ArmState.IDLE
        self.carried: Device | None = None
        self.busy_minutes = 0.0
        self.waiting_minutes = 0.0
        self.max_queue = 0
        self._queue_length = 0

    def _state(self, state: ArmState, device: Device) -> None:
        self.state = state
        self.logger.log(self.env.now, "arm_state", device_id=device.device_id,
                        source=str(device.location), destination="", device_state=device.state,
                        arm_state=state.value)

    def _move(self, target: Location, device: Device, loaded: bool) -> Generator[simpy.Event, object, None]:
        source = self.position
        distance = abs(target.x - source.x) + abs(target.y - source.y)
        duration = distance * self.config.base_travel_minutes_per_unit * self.rng.uniform(0.95, 1.05)
        self.logger.log(self.env.now, "arm_movement_start", device_id=device.device_id,
                        source=source.name, destination=target.name, device_state=device.state,
                        arm_state=self.state.value, duration_min=duration,
                        details=f"manhattan_distance={distance};loaded={str(loaded).lower()}")
        if duration:
            yield self.env.timeout(duration)
        self.position = target
        self.logger.log(self.env.now, "arm_movement_complete", device_id=device.device_id,
                        source=source.name, destination=target.name, device_state=device.state,
                        arm_state=self.state.value, duration_min=duration,
                        details=f"manhattan_distance={distance};loaded={str(loaded).lower()}")

    def transfer(self, device: Device, source: Location | Station,
                 destination: Location | Station) -> Generator[simpy.Event, object, None]:
        source_location = source.location if isinstance(source, Station) else source
        destination_location = destination.location if isinstance(destination, Station) else destination
        queued = self.resource.count >= self.resource.capacity
        queued_at = self.env.now
        if queued:
            self._queue_length += 1
            self.max_queue = max(self.max_queue, self._queue_length)
            self.logger.log(self.env.now, "resource_wait_start", device_id=device.device_id,
                            source=source_location.name, destination=destination_location.name,
                            device_state=device.state, details="waiting_for=arm")
        request = self.resource.request()
        yield request
        if queued:
            self._queue_length -= 1
        arm_wait = self.env.now - queued_at
        self.waiting_minutes += arm_wait
        device.arm_waiting_minutes += arm_wait
        device.waiting_minutes += arm_wait
        if queued:
            self.logger.log(self.env.now, "resource_wait_end", device_id=device.device_id,
                            source=source_location.name, destination=destination_location.name,
                            device_state=device.state, duration_min=arm_wait,
                            details="waited_for=arm")
        if self.carried is not None or self.state != ArmState.IDLE:
            raise RuntimeError("Arm exclusivity invariant violated")
        started = self.env.now
        try:
            self._state(ArmState.TASK_ACCEPTED, device)
            self.logger.log(self.env.now, "transfer_accepted", device_id=device.device_id,
                            source=source_location.name, destination=destination_location.name,
                            device_state=device.state, arm_state=self.state.value)
            self._state(ArmState.MOVING_TO_SOURCE, device)
            yield from self._move(source_location, device, loaded=False)
            self._state(ArmState.PICKING, device)
            if self.config.pickup_minutes:
                yield self.env.timeout(self.config.pickup_minutes)
            if isinstance(source, Station):
                source.pick(device)
                source.release_reservation(device)
            self.carried = device
            device.location = "Arm"
            self.logger.log(self.env.now, "device_picked", device_id=device.device_id,
                            source=source_location.name, destination="Arm",
                            station_id=source_location.name if isinstance(source, Station) else "",
                            device_state=device.state, arm_state=self.state.value)
            self._state(ArmState.MOVING_TO_DESTINATION, device)
            yield from self._move(destination_location, device, loaded=True)
            self._state(ArmState.PLACING, device)
            if self.config.placement_minutes:
                yield self.env.timeout(self.config.placement_minutes)
            if isinstance(destination, Station):
                destination.place(device)
            else:
                device.location = destination
                self.logger.log(self.env.now, "device_placed", device_id=device.device_id,
                                destination=destination.name, device_state=device.state)
            self.carried = None
            self.logger.log(self.env.now, "transfer_complete", device_id=device.device_id,
                            source=source_location.name, destination=destination_location.name,
                            device_state=device.state, arm_state=self.state.value)
        finally:
            self.busy_minutes += self.env.now - started
            # SimPy closes unfinished processes when the configured horizon is
            # reached. Preserve an in-transit device and non-idle arm state as
            # right-censored work instead of raising during generator cleanup.
            if self.carried is None:
                self._state(ArmState.IDLE, device)
                self.resource.release(request)
