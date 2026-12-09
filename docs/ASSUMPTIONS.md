# Assumptions and limits

## Professor-specified requirements

- 24 charging ports and 20 test benches in a 4-by-5 grid for the baseline.
- One device per station and one robotic arm carrying one device per transfer.
- Unlimited idle and done racks.
- Exponential charge durations with a 30-minute mean and exponential test durations with a 20-minute mean.
- Charge completion is a guard before assignment to testing.
- Manhattan distance controls the travel distance, with a configurable base rate and uniform plus-or-minus 5 percent variation.
- Use Python and SimPy and report event logs, turnaround, waiting, throughput, and utilization.

## Milestone 1 design decisions retained

- The controller coordinates resource reservations and arm commands.
- The arm state cycle is Idle, TaskAccepted, MovingToSource, Picking, MovingToDestination, Placing, then Idle.
- Each device moves from the idle rack to charging, then testing, then completion.
- The destination is reserved before the transfer starts. The source station remains physically occupied until the arm picks up the device.

## Implementation assumptions (configurable where applicable)

| Input | Default | Reason |
|---|---:|---|
| Arrival distribution | Exponential | A common Poisson arrival model; deterministic spacing is also available for controlled comparisons. |
| Mean time between arrivals | 15 minutes | The professor does not specify demand. Change it for low/high demand studies. |
| Simulation horizon | 480 minutes | An 8-hour shift makes a simple demonstration period. |
| Base travel rate | 0.25 simulated minutes per grid unit | Travel speed is unspecified; the sensitivity run changes it. |
| Pickup and placement | 0 minutes | The source defines travel but does not give gripper times. Both can be set in `SimulationConfig`. |
| Coordinates | Idle (0,0); chargers begin (0,2); 4-by-5 test grid begins (8,2); done rack (14,0) | Provides a consistent layout for Manhattan-distance calculation. These are model coordinates, not measured factory dimensions. |
| Completion | Done rack | The source allows a done rack or removal. `remove` changes the destination to the exit coordinate. |
| Scheduling | First-come, first-served SimPy stores and a capacity-one SimPy arm resource | Simple, explainable, and consistent with one shared arm. |
| Incomplete work | Remains in the system when the horizon ends | The model does not extend the run until all arrivals finish. Turnaround averages use completed devices; throughput counts every device whose test completed by the horizon. |

## Metric definitions

- **Turnaround:** completion time minus arrival time, averaged over devices that completed by the horizon.
- **Waiting:** time waiting for charger/test availability plus time waiting for the exclusive arm. The average in `mean_waiting_minutes` uses completed devices only; `mean_arm_wait_minutes` uses all devices admitted.
- **Throughput:** devices whose testing completed during the run divided by the horizon in hours. A tested device can still be waiting for its final transfer at the horizon.
- **Arm utilization:** transfer time from arm-resource acquisition through placement divided by horizon.
- **Charger and test utilization:** actual physical station occupancy, including time a completed device waits at a station to be picked up, divided by total capacity-time (station count times horizon). Reservation time before arrival is excluded from physical occupancy.
- **Maximum queue:** largest number of processes observed waiting for the corresponding resource. This is not a time-weighted average queue.

## Known limitations

The model does not represent collisions, acceleration, arm reach, device faults, partial charging, failed tests, rework, maintenance, priority classes, power constraints, or multiple arms. The grid uses Manhattan distance and does not block paths. Charging/test durations are independent exponential draws. Reproducibility is guaranteed for the same configuration and seed, but scenarios are not paired replications with statistical confidence intervals. A single seeded run illustrates behavior; it does not prove a general performance law.
