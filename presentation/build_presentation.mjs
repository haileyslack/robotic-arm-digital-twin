import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const RUNTIME_NODE_MODULES = "C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules";
process.env.RUNTIME_NODE_MODULES = RUNTIME_NODE_MODULES;
const SKILL_DIR = "C:/Users/Hailey Slack/.codex/plugins/cache/openai-primary-runtime/presentations/26.1207.11428/skills/presentations";
const { Presentation, PresentationFile } = await import(pathToFileURL(path.join(RUNTIME_NODE_MODULES, "@oai/artifact-tool/dist/artifact_tool.mjs")).href);
const { resolvePresentationFont, applyPresentationChartFont, finalizePresentation } = {
  ...await import(pathToFileURL(path.join(SKILL_DIR, "container_tools/artifact_tool_utils.mjs")).href),
};
const FONT = resolvePresentationFont();
const C = {
  navy: "#18364A", deep: "#122B3B", blue: "#356F9E", teal: "#18898E",
  gold: "#D4A036", pale: "#F3F7F8", white: "#FFFFFF", text: "#243B4A",
  muted: "#60717E", line: "#C9D5DB", lightTeal: "#E5F2F2", lightGold: "#F8F0DD",
};
const W = 1280, H = 720;
const presentation = Presentation.create({ slideSize: { width: W, height: H } });

function shape(slide, name, geometry, x, y, w, h, fill, stroke = "none", sw = 0) {
  return slide.shapes.add({
    geometry, name, position: { left: x, top: y, width: w, height: h }, fill,
    line: { style: "solid", fill: stroke, width: sw },
  });
}

function text(slide, name, value, x, y, w, h, opts = {}) {
  const s = shape(slide, name, "textbox", x, y, w, h, "none", "none", 0);
  s.text = value;
  s.text.style = {
    typeface: FONT, fontSize: `${opts.size ?? 17}pt`, color: opts.color ?? C.text,
    bold: Boolean(opts.bold), alignment: opts.align ?? "left",
    verticalAlignment: opts.valign ?? "middle", wrap: "square",
  };
  s.text.insets = opts.insets ?? 0;
  return s;
}

function rect(slide, name, x, y, w, h, fill, stroke = C.line, sw = 1, radius = 12) {
  return shape(slide, name, "roundRect", x, y, w, h, fill, stroke, sw);
}

function line(slide, name, x1, y1, x2, y2, color = C.teal, width = 2) {
  return shape(slide, name, "line", x1, y1, x2 - x1, y2 - y1, "none", color, width);
}

function arrow(slide, name, x, y, w = 28, h = 20, color = C.teal, rotation = 0) {
  const geometry = rotation === 90 ? "downArrow" : rotation === 180 ? "leftArrow" : "rightArrow";
  return shape(slide, name, geometry, x, y, w, h, color, "none", 0);
}

function addFooter(slide, number, dark = false) {
  const color = dark ? "#B8CBD3" : C.muted;
  text(slide, `footer-${number}`, "SSW 345  |  MILESTONE 2", 72, 678, 430, 18,
       { size: 9.5, color });
  if (number > 1) text(slide, `page-${number}`, String(number), 1170, 678, 38, 18,
                       { size: 9.5, color, align: "right" });
}

function newSlide(number, title, subtitle = "") {
  const slide = presentation.slides.add();
  slide.background.fill = C.pale;
  text(slide, `section-${number}`, "ROBOTIC ARM DIGITAL TWIN", 72, 38, 760, 22,
       { size: 10, color: C.teal, bold: true });
  text(slide, `title-${number}`, title, 72, 68, 1136, 54,
       { size: 30, color: C.navy, bold: true });
  if (subtitle) text(slide, `subtitle-${number}`, subtitle.replace(/\.$/, ""), 72, 128, 1136, 38,
                      { size: 16, color: C.muted });
  addFooter(slide, number);
  return slide;
}

function card(slide, name, x, y, w, h, heading, body, accent = C.teal) {
  rect(slide, `${name}-surface`, x, y, w, h, C.white, C.line, 1, 12);
  shape(slide, `${name}-accent`, "rect", x, y, 7, h, accent, "none", 0);
  text(slide, `${name}-heading`, heading, x + 20, y + 14, w - 38, 34,
       { size: 17, color: C.navy, bold: true });
  text(slide, `${name}-body`, body, x + 20, y + 52, w - 38, h - 62,
       { size: 14.5, color: C.text, valign: "top" });
}

// 1. Cover. The robot and station illustration uses editable PowerPoint shapes.
{
  const slide = presentation.slides.add();
  slide.background.fill = C.navy;
  shape(slide, "cover-left-rule", "rect", 72, 116, 8, 400, C.gold, "none", 0);
  text(slide, "cover-kicker", "SSW 345  |  MILESTONE 2", 110, 118, 530, 30,
       { size: 14, color: "#9FD0D1", bold: true });
  text(slide, "cover-title", "Robotic Arm\nDigital Twin", 108, 180, 570, 175,
       { size: 40, color: C.white, bold: true, valign: "top" });
  text(slide, "cover-subtitle", "SimPy implementation and performance study", 110, 374, 565, 52,
       { size: 19, color: "#D5E2E8" });
  text(slide, "cover-author", "Hailey Slack", 110, 455, 340, 30,
       { size: 16, color: C.white, bold: true });
  text(slide, "cover-method", "Discrete-event simulation  |  Python + SimPy", 110, 490, 500, 28,
       { size: 13, color: "#B8CBD3" });
  // Station blocks and a compact, editable robotic-arm illustration.
  rect(slide, "cover-charger", 900, 462, 112, 78, C.teal, C.teal, 0, 10);
  text(slide, "cover-charger-label", "CHARGE", 912, 483, 88, 30,
       { size: 14, color: C.white, bold: true, align: "center" });
  rect(slide, "cover-test", 1070, 462, 122, 78, C.gold, C.gold, 0, 10);
  text(slide, "cover-test-label", "TEST", 1085, 483, 92, 30,
       { size: 14, color: C.deep, bold: true, align: "center" });
  shape(slide, "cover-arm-base", "rect", 835, 432, 36, 108, "#37627A", "none", 0);
  shape(slide, "cover-arm-lower", "roundRect", 844, 355, 180, 22, "#D5E2E8", "none", 0);
  shape(slide, "cover-arm-upper", "roundRect", 1005, 292, 22, 90, "#D5E2E8", "none", 0);
  shape(slide, "cover-joint-a", "ellipse", 832, 345, 45, 45, C.gold, C.navy, 2);
  shape(slide, "cover-joint-b", "ellipse", 994, 277, 45, 45, C.teal, C.navy, 2);
  shape(slide, "cover-gripper-a", "rect", 997, 275, 8, 48, C.white, "none", 0);
  shape(slide, "cover-gripper-b", "rect", 1027, 275, 8, 48, C.white, "none", 0);
  text(slide, "cover-arm-label", "ONE ARM  |  ONE DEVICE PER TRANSFER", 800, 218, 400, 35,
       { size: 12, color: "#B8CBD3", align: "center" });
  line(slide, "cover-route", 865, 575, 1175, 575, "#55788C", 2);
  addFooter(slide, 1, true);
  slide.speakerNotes.text = "Introduce the project as a software model of a device-testing line. Milestone 2 implements the Milestone 1 design with Python and SimPy. The illustration is an editable concept drawing, not a photograph or a measurement of a real factory.";
}

// 2. Objective and facility overview.
{
  const slide = newSlide(2, "One arm connects charging and diagnostic testing",
    "The model studies throughput while respecting station capacity and robot movement limits.");
  const x = [76, 364, 652, 940];
  const titles = ["Idle rack", "Charging area", "Testing lab", "Done rack"];
  const bodies = ["New devices wait\nUnlimited staging", "24 ports\nOne device per port\n30-minute mean charge", "20 benches in a 4 by 5 grid\nOne device per bench\n20-minute mean test", "Completed devices\nUnlimited rack or exit"];
  const accents = [C.blue, C.teal, C.gold, C.blue];
  for (let i = 0; i < 4; i++) {
    rect(slide, `area-${i}`, x[i], 235, 220, 170, C.white, C.line, 1, 12);
    shape(slide, `area-${i}-top`, "rect", x[i], 235, 220, 9, accents[i], "none", 0);
    text(slide, `area-${i}-title`, titles[i], x[i] + 18, 260, 184, 34,
         { size: 18, bold: true, color: C.navy, align: "center" });
    text(slide, `area-${i}-body`, bodies[i], x[i] + 12, 303, 196, 88,
         { size: 14, color: C.text, align: "center" });
    if (i < 3) arrow(slide, `area-arrow-${i}`, x[i] + 238, 307, 32, 22, C.teal);
  }
  rect(slide, "objective-band", 115, 454, 1050, 112, C.navy, C.navy, 0, 12);
  text(slide, "objective-band-label", "PROJECT OBJECTIVE", 145, 472, 235, 24,
       { size: 11, color: "#9FD0D1", bold: true });
  text(slide, "objective-band-copy", "Measure how many devices finish testing per hour, then see how demand, station counts, and arm speed affect waiting and resource use.",
       145, 502, 980, 46, { size: 18, color: C.white, bold: true });
  slide.speakerNotes.text = "The professor defines 24 charging ports and 20 test benches, with one device per station. The simulation uses exponential service durations with means of 30 minutes for charging and 20 minutes for testing. The primary objective is tested devices per unit time while respecting physical and logical limits. Source: supplied project description and Milestone 1 presentation.";
}

// 3. Class responsibilities and UML mapping.
{
  const slide = newSlide(3, "The controller coordinates five required Python classes",
    "Required class names keep the earlier UML responsibilities.");
  card(slide, "uml-controller", 450, 174, 380, 103, "Controller", "Assigns resources and starts each device workflow", C.blue);
  const classCards = [
    [48, "Arm", "Moves one device; tracks position", C.teal],
    [289, "Device", "ID, state, location, and times", C.gold],
    [530, "ChargingBay", "24 ports; one device per port", C.teal],
    [771, "TestGrid", "20 benches; one device per bench", C.blue],
    [1012, "Station", "Stores ID and coordinates", C.gold],
  ];
  classCards.forEach(([x, heading, body, accent], i) =>
    card(slide, `uml-class-${i}`, x, 365, 220, 126, heading, body, accent));
  line(slide, "uml-controller-stem", 640, 277, 640, 315, C.blue, 2);
  line(slide, "uml-controller-bar", 158, 315, 1122, 315, C.blue, 2);
  classCards.forEach(([x, , , accent], i) => {
    const center = x + 110;
    line(slide, `uml-class-line-${i}`, center, 315, center, 364, accent, 2);
    arrow(slide, `uml-class-arrow-${i}`, center - 11, 344, 22, 18, accent, 90);
  });
  text(slide, "uml-map-note", "Milestone 1 FactoryController and RoboticArm map to Controller and Arm. Station and Location support the required classes.",
       105, 531, 1070, 48, { size: 14, color: C.muted, align: "center" });
  slide.speakerNotes.text = "Point to the controller at the top. It coordinates, but the Arm owns movement and the station pools own capacity. The assignment requires Arm, Controller, Device, ChargingBay, and TestGrid. Milestone 1 used the names RoboticArm and FactoryController, so this implementation keeps their responsibilities with the assignment's required names. Station is implemented directly; Charger and TestBench are Station instances. Location is a coordinate dataclass. The full UML drawing is in diagrams/class_diagram.dot and its rendered image.";
}

// 4. Native facility layout.
{
  const slide = newSlide(4, "Grid coordinates define robotic travel time",
    "Port and bench positions feed Manhattan distance.");
  text(slide, "layout-charger-heading", "CHARGING AREA  |  24 PORTS", 98, 193, 450, 27,
       { size: 13, bold: true, color: C.teal, align: "center" });
  text(slide, "layout-test-heading", "TESTING LAB  |  20 BENCHES", 625, 193, 475, 27,
       { size: 13, bold: true, color: C.gold, align: "center" });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const n = r * 6 + c + 1;
    rect(slide, `charger-${n}`, 120 + c * 66, 242 + r * 55, 52, 36, C.lightTeal, C.teal, 1, 5);
    text(slide, `charger-${n}-label`, `C${n}`, 121 + c * 66, 245 + r * 55, 50, 30,
         { size: 10.5, bold: true, color: C.navy, align: "center" });
  }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const name = `T(${r + 1}-${c + 1})`;
    rect(slide, `bench-${r}-${c}`, 660 + c * 80, 242 + r * 55, 65, 36, C.lightGold, C.gold, 1, 5);
    text(slide, `bench-${r}-${c}-label`, name, 660 + c * 80, 245 + r * 55, 65, 30,
         { size: 9.5, bold: true, color: C.navy, align: "center" });
  }
  rect(slide, "layout-idle", 88, 520, 215, 70, C.navy, C.navy, 0, 10);
  text(slide, "layout-idle-label", "Idle rack  (0, 0)", 102, 537, 188, 34,
       { size: 14, color: C.white, bold: true, align: "center" });
  rect(slide, "layout-done", 964, 520, 230, 70, C.blue, C.blue, 0, 10);
  text(slide, "layout-done-label", "Done rack / Exit  (14, 0)", 979, 537, 200, 34,
       { size: 13, color: C.white, bold: true, align: "center" });
  rect(slide, "layout-arm", 432, 525, 365, 60, C.white, C.line, 1, 10);
  text(slide, "layout-arm-label", "One arm serves all transfers", 448, 540, 332, 30,
       { size: 15, color: C.navy, bold: true, align: "center" });
  slide.speakerNotes.text = "This is a clean facility plan made with editable PowerPoint shapes. The code assigns chargers beginning at coordinate (0,2) and places the 4-by-5 test grid at (8,2). The idle rack begins at (0,0), and the done rack/exit at (14,0). These coordinates are assumptions because the professor does not provide physical measurements. Each station's location is used to calculate travel time.";
}

// 5. Device lifecycle.
{
  const slide = newSlide(5, "Each device follows a guarded lifecycle",
    "The controller reserves the next station before moving the device there.");
  const steps = [
    ["1  Arrival", "Wait at the idle rack", C.blue],
    ["2  Charge", "Use one reserved port", C.teal],
    ["3  Test", "Start only after full charge", C.gold],
    ["4  Complete", "Move to done rack or exit", C.blue],
  ];
  const sx = [75, 365, 655, 945];
  steps.forEach((s, i) => {
    rect(slide, `lifecycle-${i}`, sx[i], 250, 224, 150, C.white, C.line, 1, 12);
    shape(slide, `lifecycle-${i}-stripe`, "rect", sx[i], 250, 224, 8, s[2], "none", 0);
    text(slide, `lifecycle-${i}-title`, s[0], sx[i] + 16, 281, 192, 34,
         { size: 18, color: C.navy, bold: true, align: "center" });
    text(slide, `lifecycle-${i}-body`, s[1], sx[i] + 16, 327, 192, 48,
         { size: 15, color: C.text, align: "center" });
    if (i < 3) arrow(slide, `lifecycle-arrow-${i}`, sx[i] + 241, 310, 34, 22, C.teal);
  });
  rect(slide, "charge-guard", 208, 455, 864, 92, C.navy, C.navy, 0, 12);
  text(slide, "charge-guard-label", "TEST ASSIGNMENT GUARD", 240, 470, 245, 22,
       { size: 11, color: "#9FD0D1", bold: true });
  text(slide, "charge-guard-copy", "A device cannot request a test bench until its charge-complete event has occurred.",
       240, 499, 800, 34, { size: 17, color: C.white, bold: true });
  slide.speakerNotes.text = "The sequence follows the professor's workflow. After arrival, a device receives a charger, charges completely, waits for a test bench, receives diagnostic testing, and moves to completion. The controller logs charging_complete before it permits test assignment. `test_full_lifecycle_and_charge_before_test` checks the event order for every device.";
}

// 6. Arm state machine and travel calculation.
{
  const slide = newSlide(6, "The arm returns to Idle after every transfer",
    "Each transfer has an empty and a loaded travel leg.");
  const states = [
    ["Idle", "position known"], ["Task\nAccepted", "endpoints reserved"],
    ["Moving to\nSource", "empty arm"], ["Picking", "secure one unit"],
    ["Moving to\nDestination", "loaded arm"], ["Placing", "release unit"],
  ];
  const left = 60, width = 164, gap = 37;
  states.forEach((entry, i) => {
    const x = left + i * (width + gap);
    rect(slide, `arm-state-${i}`, x, 235, width, 106, i === 0 ? C.lightTeal : C.white,
         i === 0 ? C.teal : C.line, 1.5, 12);
    text(slide, `arm-state-${i}-name`, entry[0], x + 10, 248, width - 20, 46,
         { size: 16, color: C.navy, bold: true, align: "center" });
    text(slide, `arm-state-${i}-desc`, entry[1], x + 10, 298, width - 20, 28,
         { size: 12, color: C.muted, align: "center" });
    if (i < 5) arrow(slide, `arm-state-arrow-${i}`, x + width + 5, 278, 26, 18, C.teal);
  });
  arrow(slide, "arm-return-loop", 80, 389, 42, 26, C.gold, 180);
  line(slide, "arm-return-line", 104, 405, 1174, 405, C.gold, 2);
  line(slide, "arm-return-right-leg", 1174, 341, 1174, 405, C.gold, 2);
  line(slide, "arm-return-left-leg", 104, 341, 104, 405, C.gold, 2);
  text(slide, "arm-return-caption", "After placement, the controller releases the arm for the next command", 258, 410, 735, 30,
       { size: 13, color: C.muted, align: "center" });
  rect(slide, "motion-formula", 168, 484, 944, 104, C.navy, C.navy, 0, 12);
  text(slide, "motion-formula-title", "TRAVEL TIME", 202, 501, 180, 24,
       { size: 11, color: "#9FD0D1", bold: true });
  text(slide, "motion-formula-body", "(|x2 - x1| + |y2 - y1|)  x  base minutes per grid unit  x  random factor 0.95 to 1.05",
       202, 533, 850, 38, { size: 17, color: C.white, bold: true });
  slide.speakerNotes.text = "The six states are the Milestone 1 state machine. `Arm.transfer()` gets the capacity-one resource, accepts a task, travels to the source, picks up the device, carries it to the destination, places it, and releases the arm. Manhattan distance adds horizontal and vertical coordinate differences. Travel time multiplies that distance by a configurable base rate and a uniform random factor from 0.95 to 1.05. The source and destination are both accounted for, including empty-arm travel.";
}

// 7. SimPy concurrency.
{
  const slide = newSlide(7, "SimPy overlaps station work and serializes arm moves",
    "Simulated time jumps to arrivals and service completions.");
  const labels = ["Device A", "Device B", "Robot arm", "Test benches"];
  const y = [250, 328, 424, 520];
  labels.forEach((label, i) => {
    text(slide, `lane-label-${i}`, label, 78, y[i], 160, 28,
         { size: 15, color: C.navy, bold: true });
    line(slide, `lane-${i}`, 250, y[i] + 15, 1174, y[i] + 15, C.line, 1);
  });
  const bars = [
    ["a-charge", 300, 250, 350, 30, C.teal, "Charging"],
    ["b-charge", 475, 328, 275, 30, C.teal, "Charging"],
    ["arm-move-1", 275, 424, 190, 30, C.blue, "Transfer 1"],
    ["arm-move-2", 510, 424, 170, 30, C.blue, "Transfer 2"],
    ["arm-move-3", 720, 424, 185, 30, C.blue, "Transfer 3"],
    ["a-test", 565, 520, 355, 30, C.gold, "Testing"],
    ["b-test", 790, 520, 290, 30, C.gold, "Testing"],
  ];
  bars.forEach(([name, x, top, w, h, color, label]) => {
    rect(slide, name, x, top, w, h, color, color, 0, 7);
    text(slide, `${name}-label`, label, x + 6, top + 2, w - 12, h - 4,
         { size: 11, color: color === C.gold ? C.deep : C.white, bold: true, align: "center" });
  });
  text(slide, "time-label", "Illustrative event overlap, not a measured time scale", 278, 590, 810, 26,
       { size: 11, color: C.muted, align: "center" });
  slide.speakerNotes.text = "Explain that each lane represents work that may be active at the same time. Device A and B can charge or test concurrently because they use separate stations. The arm lane shows non-overlapping transfer blocks because the SimPy Resource has capacity one. This figure is conceptual; it is not a trace of a particular run. The actual timestamped trace is on the next slide.";
}

// 8. Event log from the actual 8-hour seed-345 run.
{
  const slide = newSlide(8, "The event log records the real device timeline",
    "Example rows for D0001 from the 480-minute demonstration run, seed 345.");
  const x = [104, 390, 700, 1010], widths = [270, 292, 292, 165];
  const headers = ["Simulated time", "Event", "Location / station", "Device state"];
  headers.forEach((h, i) => {
    shape(slide, `log-head-${i}`, "rect", x[i], 201, widths[i], 40, C.navy, C.navy, 0);
    text(slide, `log-head-text-${i}`, h, x[i] + 8, 204, widths[i] - 16, 32,
         { size: 13, color: C.white, bold: true, align: i === 0 ? "left" : "center" });
  });
  const rows = [
    ["22.0882 min", "arrival", "Idle Rack", "arrived"],
    ["22.5867 min", "charging_start", "C1", "charging"],
    ["47.2165 min", "charging_complete", "C1", "charged"],
    ["49.5461 min", "testing_start", "T(1-1)", "testing"],
    ["105.9897 min", "testing_complete", "T(1-1)", "tested"],
    ["110.1138 min", "device_completed", "Done Rack", "completed"],
  ];
  rows.forEach((row, r) => {
    const top = 243 + r * 48;
    shape(slide, `log-row-${r}`, "rect", 104, top, 1071, 48, r % 2 ? C.white : "#EAF0F2", "none", 0);
    row.forEach((cell, i) => text(slide, `log-${r}-${i}`, cell, x[i] + 8, top + 5, widths[i] - 16, 38,
      { size: 13, color: C.text, align: i === 0 ? "left" : "center" }));
  });
  text(slide, "log-file-note", "Full CSV rows also record arm states, travel duration, source and destination, and reservation/release events.",
       120, 557, 1040, 38, { size: 14, color: C.muted, align: "center" });
  slide.speakerNotes.text = "These timestamps are taken from the actual 8-hour run in results/baseline/events.csv. D0001 arrived at 22.0882 simulated minutes, began charging at 22.5867, finished charging at 47.2165, started testing at 49.5461, completed the test at 105.9897, and reached the done rack at 110.1138. The event log is produced by EventLogger and includes structured source/destination, station, device state, arm state, and duration fields.";
}

// 9. Native editable throughput chart.
{
  const slide = newSlide(9, "Demand raises throughput and waiting",
    "Baseline arrivals average 15 minutes apart; higher demand averages 6 minutes.");
  const chart = slide.charts.add("bar", {
    position: { left: 76, top: 198, width: 650, height: 405 },
    categories: ["Baseline", "Higher demand"],
    series: [{ name: "Tested per hour", values: [3.375, 4.375], fill: C.teal }],
    barOptions: { direction: "column", grouping: "clustered", gapWidth: 100 },
    hasLegend: false,
    dataLabels: { showValue: true, position: "outEnd", textStyle: { typeface: FONT, fontSize: "12pt", bold: true, fill: C.navy } },
    xAxis: { textStyle: { typeface: FONT, fontSize: "12pt", fill: C.text }, majorGridlines: null },
    yAxis: { min: 0, max: 5, majorUnit: 1, title: { text: "Devices tested per hour", textStyle: { typeface: FONT, fontSize: "11pt", fill: C.muted } }, textStyle: { typeface: FONT, fontSize: "10pt", fill: C.muted }, majorGridlines: { style: "solid", fill: "#D8E1E5", width: 1 } },
  });
  applyPresentationChartFont(chart, { fontFamily: FONT });
  card(slide, "baseline-metrics", 775, 218, 395, 145, "Baseline", "81 devices tested\n19.0 min mean wait\n69.1% arm utilization", C.teal);
  card(slide, "high-metrics", 775, 388, 395, 145, "Higher demand", "105 devices tested\n401.4 min mean wait\n95.7% arm utilization", C.gold);
  text(slide, "result-qualification", "Mean wait covers devices completed within the run; 141 high-demand arrivals were still in the system at 24 hours.",
       96, 614, 1080, 34, { size: 12, color: C.muted, align: "center" });
  slide.speakerNotes.text = "This editable native column chart uses results/scenario_comparison.csv, seed 345, a 1,440-minute horizon. The baseline tested 81 devices, equivalent to 3.375 devices per hour. Higher demand tested 105, or 4.375 per hour. However, the mean wait among devices that completed the full lifecycle rose from 18.981 to 401.386 minutes, and 141 devices remained at the horizon. The assumption behind higher demand is a mean interarrival time of six minutes. This one-seed comparison is evidence about this modeled configuration, not a universal estimate.";
}

// 10. Native editable utilization chart and capacity cases.
{
  const slide = newSlide(10, "The arm is the tightest resource in the heavy-demand run",
    "Utilization compares physical busy time with the resource's available capacity-time.");
  const chart = slide.charts.add("bar", {
    position: { left: 72, top: 202, width: 720, height: 390 },
    categories: ["Baseline", "High demand", "Slower arm"],
    series: [
      { name: "Arm", values: [69.1414, 95.7079, 90.4309], fill: C.navy },
      { name: "Chargers", values: [8.7631, 47.0927, 27.1680], fill: C.teal },
      { name: "Test benches", values: [7.4342, 43.4726, 24.45], fill: C.gold },
    ],
    barOptions: { direction: "column", grouping: "clustered", gapWidth: 75 },
    legend: { position: "bottom", overlay: false, textStyle: { typeface: FONT, fontSize: "10pt", fill: C.text } },
    xAxis: { textStyle: { typeface: FONT, fontSize: "10pt", fill: C.text }, majorGridlines: null },
    yAxis: { min: 0, max: 100, majorUnit: 20, title: { text: "Utilization (%)", textStyle: { typeface: FONT, fontSize: "10pt", fill: C.muted } }, textStyle: { typeface: FONT, fontSize: "9pt", fill: C.muted }, majorGridlines: { style: "solid", fill: "#D8E1E5", width: 1 } },
  });
  applyPresentationChartFont(chart, { fontFamily: FONT });
  card(slide, "capacity-case-chargers", 822, 220, 350, 118, "Four chargers", "80 tested  |  3.33 per hour\nCharger use: 52.6%", C.teal);
  card(slide, "capacity-case-benches", 822, 362, 350, 118, "Four test benches", "81 tested  |  3.38 per hour\nBench use: 33.3%", C.gold);
  text(slide, "bottleneck-note", "Slowing travel to 0.60 min per grid unit lowers throughput to 1.83 per hour and raises mean completed-device wait to 404.0 minutes.",
       828, 501, 330, 90, { size: 13.5, color: C.navy, bold: true, valign: "top" });
  text(slide, "utilization-note", "One experiment per case, seed 345. Utilization is not the same as throughput.",
       92, 613, 1100, 28, { size: 12, color: C.muted, align: "center" });
  slide.speakerNotes.text = "The chart is an editable native PowerPoint chart. Baseline arm utilization is 69.14%; under high demand it is 95.71%, while charger and test resources also rise. Under slower arm travel (0.60 minutes per grid unit), arm utilization is 90.43%, tested output is 1.83 per hour, and completed-device mean waiting is 404.0 minutes. Limited-resource scenarios are also actual runs: four chargers yielded 3.33 tested/hour; four benches yielded 3.38/hour. The arm is the bottleneck under high demand and slow travel because it approaches full utilization and develops the largest queue. Results use a single seed; repeated replications would support stronger generalization.";
}

// 11. Verification and limitations.
{
  const slide = newSlide(11, "Core safety rules are checked by 13 automated tests",
    "The tests exercise workflow order, capacity, movement, reproducibility, and reported metrics.");
  card(slide, "verified", 78, 202, 525, 340, "Verified in code and tests",
       "Charge completes before test starts\nOne arm transfer runs at a time\nOne device per station\nDestination reservation precedes movement\nStations return to service after pickup\nTravel stays within plus or minus 5%\nFixed seed reproduces event times\n\n13 tests passed", C.teal);
  card(slide, "limits", 652, 202, 525, 340, "Current model limits",
       "No arm collision or reach checks\nNo hardware calibration\nNo device faults, test failure, or rework\nPickup and placement default to zero\nOne seeded replication per scenario\n\nNext: repeat seeds, add confidence intervals, then model arm access and rework", C.gold);
  text(slide, "verification-command", "Run:  python -m pytest -p no:cacheprovider", 160, 580, 960, 34,
       { size: 15, color: C.navy, bold: true, align: "center" });
  slide.speakerNotes.text = "The latest test run reports 13 passed. The tests verify modeled software invariants, not physical robot safety. A model with Manhattan paths does not know whether real stations obstruct reach or cause a collision. The assumptions and testing boundary are documented in docs/ASSUMPTIONS.md and docs/VERIFICATION_REPORT.md. Future work should repeat experiments over multiple seeds and report intervals before making strong planning claims.";
}

// 12. Questions.
{
  const slide = presentation.slides.add();
  slide.background.fill = C.navy;
  shape(slide, "questions-rule", "rect", 90, 160, 8, 360, C.gold, "none", 0);
  text(slide, "questions-title", "Questions?", 135, 225, 720, 92,
       { size: 44, color: C.white, bold: true });
  text(slide, "questions-subtitle", "I can walk through the model, the assumptions, or the results.",
       138, 330, 815, 60, { size: 20, color: "#D5E2E8" });
  text(slide, "questions-topics", "Resource capacity   |   Arm bottleneck   |   SimPy workflow", 138, 426, 870, 30,
       { size: 14, color: "#9FD0D1" });
  addFooter(slide, 12, true);
  slide.speakerNotes.text = "Pause for questions. Invite the audience to ask about capacity choices, the one-arm bottleneck, or how the SimPy event model works.";
}

// 13. Closing.
{
  const slide = presentation.slides.add();
  slide.background.fill = C.deep;
  shape(slide, "close-accent", "rect", 0, 0, 1280, 11, C.gold, "none", 0);
  text(slide, "close-title", "Thank you", 82, 185, 760, 90,
       { size: 44, color: C.white, bold: true });
  text(slide, "close-project", "Robotic Arm Digital Twin", 86, 294, 780, 45,
       { size: 22, color: "#9FD0D1", bold: true });
  text(slide, "close-takeaway", "A single arm can become the limiting resource as device demand rises.",
       86, 376, 850, 70, { size: 19, color: C.white });
  text(slide, "close-context", "This conclusion applies to the modeled assumptions and the tested scenarios.",
       86, 465, 880, 38, { size: 13, color: "#B8CBD3" });
  rect(slide, "close-chip-1", 86, 548, 210, 47, C.teal, C.teal, 0, 10);
  text(slide, "close-chip-1-text", "24 charging ports", 96, 555, 190, 32,
       { size: 14, color: C.white, bold: true, align: "center" });
  rect(slide, "close-chip-2", 320, 548, 205, 47, C.gold, C.gold, 0, 10);
  text(slide, "close-chip-2-text", "20 test benches", 331, 555, 184, 32,
       { size: 14, color: C.deep, bold: true, align: "center" });
  rect(slide, "close-chip-3", 550, 548, 220, 47, C.blue, C.blue, 0, 10);
  text(slide, "close-chip-3-text", "One robotic arm", 562, 555, 196, 32,
       { size: 14, color: C.white, bold: true, align: "center" });
  addFooter(slide, 13, true);
  slide.speakerNotes.text = "Close by restating the evidence carefully: a single arm becomes a limiting resource under the selected high-demand and slower-travel scenarios. The model makes the assumption visible and configurable. Thank the audience.";
}

// Render editable deck previews and export a draft for the required finalizer.
const buildDir = path.join(HERE, ".build");
const finalPath = path.join(HERE, "Milestone_2_Presentation_HaileySlack_Deliverable.pptx");
await fs.mkdir(buildDir, { recursive: true });
const previews = path.join(buildDir, "slides");
await fs.mkdir(previews, { recursive: true });
for (const [index, slide] of presentation.slides.items.entries()) {
  const png = await presentation.export({ slide, format: "png", scale: 1 });
  await fs.writeFile(path.join(previews, `slide-${String(index + 1).padStart(2, "0")}.png`),
                     new Uint8Array(await png.arrayBuffer()));
}
const montage = await presentation.export({ format: "png", montage: true });
await fs.writeFile(path.join(buildDir, "montage.png"), new Uint8Array(await montage.arrayBuffer()));
const candidatePath = path.join(buildDir, "candidate.pptx");
await (await PresentationFile.exportPptx(presentation)).save(candidatePath);
execFileSync("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe",
  [path.join(HERE, "set_chart_workbook_fonts.py"), candidatePath, FONT], { stdio: "inherit" });

const requirements = {
  requestedContentSlideCount: 12,
  requiredNativeChartOwnerSlides: [9, 10],
  requiredNativeTableOwnerSlides: [],
};
const result = await finalizePresentation({
  ...requirements,
  workspaceDir: ROOT,
  candidatePath,
  finalPath,
  pythonExecutable: "C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe",
  integrityValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(SKILL_DIR, "container_tools/inspect_presentation_layout_geometry.py"),
  layoutArgs: ["--expected-slide-size-emu", "12192000,6858000", "--validate-bullet-geometry"],
  fontPolicy: { basis: "default" },
  verifyArtifactToolImport: true,
  receiptPath: path.join(ROOT, ".presentation-validation-deliverable.json"),
});
console.log(JSON.stringify({ font: FONT, slides: presentation.slides.items.length,
  finalPath, result }, null, 2));
