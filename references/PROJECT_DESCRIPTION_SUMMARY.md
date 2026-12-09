# Professor's final project description: readable notes

## Goal

Model and simulate a digital twin of an automated device-testing line. One robotic arm transfers electronics between charging and diagnostic-testing resources. The goal is to increase the number of devices tested per unit time while respecting capacity, motion, and coordination constraints. This is software simulation, not a hardware build.

## Areas and baseline capacities

| Area | Role | Baseline capacity |
|---|---|---:|
| Idle rack | New arrivals wait for assignment | Unlimited |
| Charging area | One device per charging port | 24 ports, C1-C24 |
| Testing lab | One device per test bench | 20 benches, 4 by 5 grid, T(1-1)-T(4-5) |
| Done rack | Completed devices wait or leave | Unlimited |

## Required lifecycle

1. A device arrives at the idle rack.
2. The controller reserves an open charger and commands an arm transfer.
3. The device charges for a random duration, with an exponential distribution and a 30-minute mean.
4. After charging finishes, the controller reserves an open test bench.
5. The arm moves the device to that bench. The workflow requires full charge before test assignment.
6. Testing takes a random duration, with an exponential distribution and a 20-minute mean.
7. After testing, the arm moves the device to the done rack or it exits.

The sequence repeats as new devices arrive. One arm carries one device at a time. Travel uses Manhattan distance multiplied by a configurable base travel rate and a uniform plus-or-minus 5 percent factor. The controller tracks arm position and issues explicit movement commands.

## Project work

The course description asks students to model the system in UML, implement it in Python and SimPy, then analyze and verify performance, safety, and efficiency. Experiment inputs include arrivals, station capacities, arm travel time, and scheduling/control choices. Useful results include throughput, waiting, turnaround, and resource utilization.
