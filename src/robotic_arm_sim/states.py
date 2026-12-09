"""State definitions for devices and the robotic arm."""

from enum import StrEnum


class DeviceState(StrEnum):
    ARRIVED = "arrived"
    WAITING_FOR_CHARGER = "waiting_for_charger"
    TO_CHARGER = "to_charger"
    CHARGING = "charging"
    CHARGED = "charged"
    TESTED = "tested"
    WAITING_FOR_TEST = "waiting_for_test"
    TO_TEST = "to_test"
    TESTING = "testing"
    COMPLETED = "completed"


class ArmState(StrEnum):
    IDLE = "idle"
    TASK_ACCEPTED = "task_accepted"
    MOVING_TO_SOURCE = "moving_to_source"
    PICKING = "picking"
    MOVING_TO_DESTINATION = "moving_to_destination"
    PLACING = "placing"
