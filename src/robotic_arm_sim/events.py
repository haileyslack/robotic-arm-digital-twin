"""Structured timestamped event collection and CSV export."""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Any


class EventLogger:
    FIELDS = [
        "time_min", "device_id", "event_type", "source", "destination",
        "station_id", "device_state", "arm_state", "duration_min", "details",
    ]

    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []

    def log(
        self, time_min: float, event_type: str, *, device_id: str = "",
        source: str = "", destination: str = "", station_id: str = "",
        device_state: str = "", arm_state: str = "", duration_min: float | None = None,
        details: str = "",
    ) -> None:
        self.records.append({
            "time_min": round(float(time_min), 4), "device_id": device_id,
            "event_type": event_type, "source": source, "destination": destination,
            "station_id": station_id, "device_state": device_state,
            "arm_state": arm_state,
            "duration_min": "" if duration_min is None else round(float(duration_min), 4),
            "details": details,
        })

    def to_csv(self, path: str | Path) -> Path:
        output = Path(path)
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=self.FIELDS)
            writer.writeheader()
            writer.writerows(self.records)
        return output
