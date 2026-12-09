# Student guide: understanding the Robotic Arm Digital Twin

This guide explains the finished Milestone 2 model in everyday language first, then connects that explanation to the code. Start with the short version: devices arrive, wait for a charger, charge, wait for a test bench, get tested, then leave. A controller decides where a device can go. One arm performs every physical transfer. SimPy advances the clock to the next event instead of making the computer wait in real time.

## 1. What the digital twin represents

The model represents one electronics testing line: an unlimited idle rack, 24 chargers, 20 test benches in a 4-by-5 grid, one robotic arm, and a done rack or exit. It gives you a safe way to try different demand, station counts, and arm travel speeds without building hardware. The professor defines the station counts and the average charging/testing times. The arrival rate, travel rate, and horizon are assumptions, so they are configurable. See [ASSUMPTIONS.md](ASSUMPTIONS.md).

## 2. Discrete-event simulation and SimPy

**Simple explanation:** the program jumps from one meaningful event to the next. It does not need to check every second. A charging completion scheduled at minute 42 advances the simulated clock directly to minute 42 if that is the next event.

**Technical explanation:** SimPy is a discrete-event simulation library. `FactorySimulation` creates a `simpy.Environment`. Generator processes yield `env.timeout(...)` events, and SimPy schedules them by simulated time. The wall clock may take less than a second to process many simulated hours.

The simulation uses minutes internally. For example, a 480-minute horizon represents an 8-hour shift, but the simulation does not take eight hours to run.

## 3. Main classes and files

| Class | Plain-language job | Code location |
|---|---|---|
| `Device` | Keeps a device ID, current state/location, and its arrival, charge, test, completion, and wait times. | `src/robotic_arm_sim/model.py` |
| `Station` | Represents one physical charger or test bench. It separately tracks a reservation and the device physically occupying it. | `src/robotic_arm_sim/model.py` |
| `ChargingBay` | Owns the 24 charger tokens, labels them C1-C24, and gives an available charger to the next waiting device. | `src/robotic_arm_sim/model.py` |
| `TestGrid` | Owns the test benches and names them T(1-1) through T(4-5). | `src/robotic_arm_sim/model.py` |
| `Arm` | Owns one `simpy.Resource(capacity=1)`, its position, state, carried device, and transfer time. | `src/robotic_arm_sim/model.py` |
| `Controller` | Runs each device's process: reserve, move, charge, reserve test bench, move, test, and complete. | `src/robotic_arm_sim/simulation.py` |
| `FactorySimulation` | Builds the environment, resources, random-number streams, runs the horizon, and computes results. | `src/robotic_arm_sim/simulation.py` |
| `EventLogger` | Records timestamped, structured events and writes `events.csv`. | `src/robotic_arm_sim/events.py` |
| `SimulationConfig` | Holds defaults and validates the experiment inputs. | `src/robotic_arm_sim/config.py` |

### How these match the Milestone 1 UML

The professor's required Python names are `Arm` and `Controller`; they carry the same roles the Milestone 1 diagram called `RoboticArm` and `FactoryController`. Milestone 1's `Station` is implemented directly. `Charger` and `TestBench` are individual `Station` objects owned by `ChargingBay` and `TestGrid`. The Milestone 1 `Transfer` is represented by `Arm.transfer(...)` plus movement events rather than a persistent object. `Location` is a coordinate dataclass. The visual is in `diagrams/class_diagram.png` and the editable source is `diagrams/class_diagram.dot`.

## 4. One device's complete trip

1. `_arrivals()` in `FactorySimulation` waits for the next interarrival time and creates `D0001`, `D0002`, and so on.
2. `Controller.process_device()` logs the arrival and asks `ChargingBay.reserve()` for an open port. A reserved port cannot be assigned to a second device, even while the arm is on its way.
3. The controller sends the arm from the idle rack to the charger. `Arm.transfer()` obtains the capacity-one arm resource, moves to the source, picks up one device, moves while loaded, and places it.
4. The device charges for `rng.expovariate(1 / mean_charge_minutes)`. The mean is 30 minutes in the professor's baseline.
5. After the `charging_complete` event, the controller reserves a bench. The device remains physically at its charger while it waits. This matters because the occupied charger cannot accept another device.
6. The arm picks up the charged device, releasing the source charger only after pickup, then places it at the reserved test bench.
7. Testing uses the same exponential-duration pattern with a 20-minute mean. The test bench stays occupied until the arm picks the device up.
8. The arm moves the tested device to the done rack or exit. The controller records `device_completed`.

See `diagrams/sequence_diagram.png`, `diagrams/device_lifecycle.png`, and `diagrams/robot_arm_state_machine.png`.

## 5. Reservation, occupancy, and the single arm

**Simple explanation:** reservation means the destination is promised to this device. Occupancy means the device is physically sitting there. A station cannot be given to another device until the old device has been picked up.

`Station.reserve()` or its containing pool removes a station token from a SimPy `Store`. `Station.place()` checks the reservation and checks that no device is present. `Station.pick()` checks that the matching device is there. `Station.release_reservation()` returns the token to the owner pool only after pickup. This prevents double-booking and early release.

`Arm.transfer()` requests a `simpy.Resource` with capacity one. If another process owns the arm, the next transfer waits. The arm holds at most one `Device` in `self.carried`. The owner resource covers both travel legs and placement, so transfers cannot overlap.

The resource pool regression test checks that a used charger and test bench return to the right shared pool and can be reused. This check caught and fixed a bug during development.

## 6. State machines

The robotic arm follows the Milestone 1 cycle:

```text
Idle -> TaskAccepted -> MovingToSource -> Picking
     -> MovingToDestination -> Placing -> Idle
```

Each state change goes through `Arm._state()` and appears in the event log. The device has a separate lifecycle: arrived, waiting for charger, charging, fully charged, waiting for testing, testing, tested, completed. The controller explicitly checks for a charge-completion time before it sends a device to a test bench.

## 7. Motion and time distributions

Manhattan distance is the horizontal distance plus the vertical distance:

```python
distance = abs(target.x - source.x) + abs(target.y - source.y)
travel_minutes = distance * base_rate * rng.uniform(0.95, 1.05)
```

For example, from `(2, 7)` to `(9, 3)`, distance is `|9-2| + |3-7| = 7 + 4 = 11` grid units. The arm pays for both empty travel to the source and loaded travel to the destination.

An exponential distribution is a way to represent random time between independent events. The parameter supplied to Python is a rate, so the implementation uses `1 / mean_minutes`; that makes the expected value the requested 30 minutes for charging or 20 minutes for testing. Individual samples vary around that mean.

The model uses separate seeded random streams for arrivals, service durations, and arm travel. The same seed and same configuration reproduce the same event record. A fixed seed does not mean every device takes exactly the average duration.

## 8. Performance measures and interpreting the evidence

- **Throughput:** number of devices whose test completed by the horizon divided by simulated hours. In the baseline experiment, 81 devices finished testing in 24 hours, or 3.38 devices/hour.
- **Turnaround:** complete time minus arrival time. The baseline average of 78.1 minutes is calculated over 81 devices that reached the done rack during the run.
- **Waiting:** station-resource waiting plus arm-resource waiting. The baseline completed devices averaged 19.0 minutes waiting.
- **Utilization:** busy minutes divided by available capacity-time. In the baseline, the arm was busy 69.1% of the 24-hour horizon; charger utilization was 8.8%, and test-bench utilization was 7.4%.
- **Remaining at horizon:** devices that arrived but had not reached completion when the run stopped. The baseline had 1. In the high-demand case, 141 remained, so the reported completed-device turnaround is a subset and should not be read as the average for all arrivals.

Under high demand (mean 6 minutes between arrivals), the arm reached 95.7% utilization and the maximum arm queue rose to 32. Throughput increased only from 3.38 to 4.38 tested devices/hour, while average wait among completed devices increased from 19.0 to 401.4 minutes. This supports the conclusion that the single arm becomes a bottleneck under that demand level. In lower-demand runs, the arm has more spare capacity.

The figures are under `results/figures/`. They show one seeded experiment, not a statistical confidence interval. Different random seeds can shift results.

## 9. Automated checks

Run `python -m pytest -p no:cacheprovider`. The suite has 13 tests for baseline station counts/labels, invalid config, charge-before-test, single-arm serialization, resource waiting, reusable station tokens, Manhattan distance, travel-time bounds, metric consistency, fixed-seed reproducibility, horizon behavior, output-file writing, and done-rack/removal completion.

The tests check model invariants and a reproducible simulation; they do not verify hardware, realism of the chosen travel rate, or the professor's eventual grading interpretation.

## 10. Run and demonstrate

```powershell
python -m pip install -e ".[analysis,test]"
python -m robotic_arm_sim --horizon 480 --seed 345 --output results/recording_demo
python -m pytest -p no:cacheprovider
```

In the recording, explain the JSON metrics, then open `events.csv` and search for `arrival`, `arm_movement_start`, `charging_start`, `charging_complete`, `testing_start`, `testing_complete`, and `device_completed`. The full walkthrough and likely questions are in [PRESENTATION_GUIDE.md](PRESENTATION_GUIDE.md).
