import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const RUNTIME = "C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules";
process.env.RUNTIME_NODE_MODULES = RUNTIME;
const SKILL = "C:/Users/Hailey Slack/.codex/plugins/cache/openai-primary-runtime/presentations/26.1207.11428/skills/presentations";
const { Presentation, PresentationFile } = await import(pathToFileURL(path.join(RUNTIME, "@oai/artifact-tool/dist/artifact_tool.mjs")).href);
const { resolvePresentationFont, applyPresentationChartFont, finalizePresentation } = await import(pathToFileURL(path.join(SKILL, "container_tools/artifact_tool_utils.mjs")).href);
const FONT = resolvePresentationFont();
const C = { navy: "#18364A", deep: "#122B3B", blue: "#356F9E", teal: "#18898E", gold: "#D4A036", pale: "#F3F7F8", white: "#FFFFFF", text: "#243B4A", muted: "#60717E", line: "#C9D5DB", light: "#E5F2F2" };
const W = 1280, H = 720;
const deck = Presentation.create({ slideSize: { width: W, height: H } });

function shape(slide, name, geometry, x, y, w, h, fill, stroke = "none", sw = 0) {
  return slide.shapes.add({ geometry, name, position: { left: x, top: y, width: w, height: h }, fill, line: { style: "solid", fill: stroke, width: sw } });
}
function text(slide, name, value, x, y, w, h, o = {}) {
  const s = shape(slide, name, "textbox", x, y, w, h, "none"); s.text = value;
  s.text.style = { typeface: FONT, fontSize: `${o.size ?? 17}pt`, color: o.color ?? C.text, bold: !!o.bold, alignment: o.align ?? "left", verticalAlignment: o.valign ?? "middle", wrap: "square" };
  s.text.insets = 0; return s;
}
function box(slide, name, x, y, w, h, fill = C.white, stroke = C.line) { return shape(slide, name, "roundRect", x, y, w, h, fill, stroke, 1); }
function rule(slide, name, x1, y1, x2, y2, color = C.teal, sw = 2) { return shape(slide, name, "line", x1, y1, x2 - x1, y2 - y1, "none", color, sw); }
function card(slide, name, x, y, w, h, heading, body, accent = C.teal) {
  box(slide, `${name}-box`, x, y, w, h); shape(slide, `${name}-bar`, "rect", x, y, 7, h, accent);
  text(slide, `${name}-title`, heading, x + 20, y + 12, w - 38, 32, { size: 17, color: C.navy, bold: true });
  text(slide, `${name}-body`, body, x + 20, y + 49, w - 38, h - 57, { size: 14, color: C.text, valign: "top" });
}
function baseSlide(n, title, subtitle) {
  const s = deck.slides.add(); s.background.fill = C.pale;
  text(s, `eyebrow-${n}`, "ROBOTIC ARM DIGITAL TWIN  |  MILESTONE 3", 70, 34, 1000, 22, { size: 10, color: C.teal, bold: true });
  text(s, `title-${n}`, title, 70, 66, 1140, 54, { size: 29, color: C.navy, bold: true });
  text(s, `subtitle-${n}`, subtitle.replace(/\.$/, ""), 70, 123, 1140, 34, { size: 15, color: C.muted });
  text(s, `footer-${n}`, "SSW 345  |  PERFORMANCE EXPERIMENTS + VERIFICATION", 70, 680, 700, 17, { size: 9, color: C.muted });
  text(s, `page-${n}`, String(n), 1170, 680, 36, 17, { size: 9, color: C.muted, align: "right" });
  return s;
}

// 1 — Cover
{
  const s = deck.slides.add(); s.background.fill = C.navy;
  shape(s, "cover-accent", "rect", 72, 114, 8, 430, C.gold);
  text(s, "cover-kicker", "SSW 345  |  MILESTONE 3", 108, 124, 620, 30, { size: 14, color: "#9FD0D1", bold: true });
  text(s, "cover-title", "Performance Experiments\nand Verification", 106, 187, 740, 145, { size: 38, color: C.white, bold: true, valign: "top" });
  text(s, "cover-sub", "Robotic Arm Digital Twin  |  Python + SimPy", 110, 361, 680, 40, { size: 19, color: "#D5E2E8" });
  text(s, "cover-name", "Hailey Slack", 110, 454, 420, 30, { size: 16, color: C.white, bold: true });
  box(s, "cover-flow-1", 850, 440, 122, 74, C.teal, C.teal); text(s, "cover-flow-1-t", "CHARGE", 860, 460, 102, 30, { size: 14, color: C.white, bold: true, align: "center" });
  box(s, "cover-flow-2", 1040, 440, 128, 74, C.gold, C.gold); text(s, "cover-flow-2-t", "TEST", 1050, 460, 108, 30, { size: 14, color: C.deep, bold: true, align: "center" });
  rule(s, "cover-flow-arrow", 972, 477, 1036, 477, "#D5E2E8", 3);
  text(s, "cover-footer", "SSW 345  |  MILESTONE 3", 72, 680, 420, 17, { size: 9, color: "#B8CBD3" });
  s.speakerNotes.text = "This presentation focuses on Milestone 3: measuring how system settings affect results and verifying a key safety rule. The software simulates one robotic arm, charging ports, test benches, and device flow.";
}

// 2 — System and question
{
  const s = baseSlide(2, "The model tests one device flow through the facility", "Question: how do demand, station capacity, and arm speed affect throughput and waiting?");
  const labels = [["1  Arrival", "Device waits at idle rack", C.blue], ["2  Charge", "One of 24 ports", C.teal], ["3  Test", "One of 20 benches", C.gold], ["4  Complete", "Done rack or exit", C.blue]];
  labels.forEach(([h,b,c],i)=>{ const x=82+i*291; card(s,`flow-${i}`,x,230,230,128,h,b,c); if(i<3){rule(s,`flow-line-${i}`,x+230,294,x+276,294,C.teal,2); shape(s,`flow-arrow-${i}`,"rightArrow",x+254,284,26,20,C.teal);} });
  card(s,"baseline",98,420,500,140,"Baseline configuration","One arm  |  24 chargers  |  20 benches (4 × 5)\nMean arrival gap: 15 min  |  Charge: 30 min  |  Test: 20 min",C.blue);
  card(s,"objective",662,420,520,140,"What we measure","Tested devices per hour, waiting time, resource use, and queue lengths",C.gold);
  s.speakerNotes.text = "Describe the simulated system and the experimental question. The device must charge before testing. The racks are unlimited buffers. The base capacities and service means come from the project description; arrival rate and motion rate are configurable model assumptions.";
}

// 3 — Experimental design table
{
  const s = baseSlide(3, "Six controlled scenarios explore performance", "Each run lasts 24 simulated hours and uses seed 345; one setting changes at a time from baseline.");
  const rows = [
    ["Low demand", "40 min mean arrival gap"], ["Baseline", "15 min mean arrival gap"], ["High demand", "6 min mean arrival gap"],
    ["Four chargers", "24 → 4 ports"], ["Four test benches", "20 → 4 benches"], ["Slower arm", "0.25 → 0.60 min per layout unit"],
  ];
  text(s,"table-head-a","SCENARIO",112,194,360,28,{size:12,color:C.muted,bold:true}); text(s,"table-head-b","SETTING CHANGED",498,194,480,28,{size:12,color:C.muted,bold:true});
  rows.forEach(([a,b],i)=>{ const y=226+i*55; box(s,`scenario-row-${i}`,98,y,1084,48,i%2?C.white:"#E9F0F2","none"); text(s,`scenario-name-${i}`,a,116,y+5,340,36,{size:15,color:C.navy,bold:true}); text(s,`scenario-value-${i}`,b,498,y+5,570,36,{size:15}); });
  text(s,"design-note","Outputs: arrivals, tested/completed, throughput, wait, utilization, and peak queues. One seed per scenario makes this an exploratory comparison, not a statistical confidence estimate.",112,576,1060,58,{size:14,color:C.muted});
  s.speakerNotes.text = "Explain that the experiment runner fixes the seed and horizon for comparability. Arrival-rate cases change the mean time between arrivals. The capacity experiments change charger or bench count. The last case slows the arm's travel rate. Since each case is one stochastic run, trends should be treated as exploratory.";
}

// 4 — Throughput chart
{
  const s = baseSlide(4, "Higher demand increases throughput, but the gain is limited", "Completed tests per simulated hour across the six 24-hour scenarios.");
  const chart=s.charts.add("bar",{position:{left:82,top:188,width:760,height:438},categories:["Low demand","Baseline","High demand","4 chargers","4 benches","Slower arm"],series:[{name:"Tested per hour",values:[1.1667,3.375,4.375,3.3333,3.375,1.8333],fill:C.teal}],barOptions:{direction:"column",grouping:"clustered",gapWidth:75},hasLegend:false,dataLabels:{showValue:true,position:"outEnd",textStyle:{typeface:FONT,fontSize:"11pt",bold:true,fill:C.navy}},xAxis:{textStyle:{typeface:FONT,fontSize:"10pt",fill:C.text},majorGridlines:null},yAxis:{min:0,max:5,majorUnit:1,title:{text:"Devices tested per hour",textStyle:{typeface:FONT,fontSize:"11pt",fill:C.muted}},textStyle:{typeface:FONT,fontSize:"10pt",fill:C.muted},majorGridlines:{style:"solid",fill:"#D8E1E5",width:1}}});
  applyPresentationChartFont(chart,{fontFamily:FONT});
  card(s,"tp-baseline",888,222,300,132,"Baseline","81 tested\n3.38 devices/hour",C.blue);
  card(s,"tp-high",888,382,300,132,"High demand","105 tested\n4.38 devices/hour",C.gold);
  text(s,"tp-note","The 6-minute arrival case received 241 devices; 141 were still in the system when the run stopped.",102,631,1060,28,{size:12,color:C.muted,align:"center"});
  s.speakerNotes.text = "The chart shows throughput, defined as successfully tested devices divided by the 24-hour horizon. Higher demand increases throughput from 3.375 to 4.375 per hour, but many arrivals remain unfinished. Four chargers and four benches are separate one-setting comparisons. These are measured single-run results.";
}

// 5 — Waiting and utilization analysis
{
  const s=baseSlide(5,"Waiting and arm use show the pressure point","Under high demand, the arm is busy nearly all the time and the queue grows.");
  const chart=s.charts.add("bar",{position:{left:76,top:190,width:650,height:410},categories:["Baseline","High demand","Slower arm"],series:[{name:"Mean wait (minutes)",values:[18.981,401.3859,404.0204],fill:C.gold}],barOptions:{direction:"column",grouping:"clustered",gapWidth:110},hasLegend:false,dataLabels:{showValue:true,position:"outEnd",textStyle:{typeface:FONT,fontSize:"10pt",bold:true,fill:C.navy}},xAxis:{textStyle:{typeface:FONT,fontSize:"11pt",fill:C.text},majorGridlines:null},yAxis:{min:0,max:500,majorUnit:100,title:{text:"Mean wait (minutes)",textStyle:{typeface:FONT,fontSize:"10pt",fill:C.muted}},textStyle:{typeface:FONT,fontSize:"9pt",fill:C.muted},majorGridlines:{style:"solid",fill:"#D8E1E5",width:1}}});
  applyPresentationChartFont(chart,{fontFamily:FONT});
  card(s,"arm-use",780,214,410,145,"Arm utilization","Baseline: 69.1%\nHigh demand: 95.7%\nSlower arm: 90.4%",C.teal);
  card(s,"arm-queue",780,388,410,145,"Queue and flow","Peak arm queue: 7 → 32 (baseline to high demand)\nSlower arm tested only 44 vs. 81 baseline",C.blue);
  text(s,"wait-caveat","Waiting averages include only devices that completed the workflow before the horizon; unfinished devices are counted separately.",94,616,1090,32,{size:12,color:C.muted,align:"center"});
  s.speakerNotes.text="The high-demand mean wait is 401.4 minutes for devices that completed, while 141 devices were unfinished. That completed-only average does not include unfinished devices and should be interpreted with that caveat. Arm utilization reaches 95.7% and the peak queue is 32, so arm movement is a strong candidate bottleneck in this configuration. The slower-arm case supports this diagnosis, but more replications are needed.";
}

// 6 — Safety verification
{
  const s=baseSlide(6,"Verified safety property: charge before test","The model prevents an uncharged device from entering testing.");
  box(s,"property-box",98,196,1084,108,C.light,C.teal); text(s,"property-label","PROPERTY",124,210,190,26,{size:12,color:C.teal,bold:true});
  text(s,"property-text","For every device, testing_start happens only after that same device's charging_complete event.",124,242,1020,44,{size:20,color:C.navy,bold:true});
  card(s,"enforcement",104,346,500,164,"How the code enforces it","The controller waits for the charging process to finish. A runtime guard raises an error if charge_completed_at is missing before the test transfer.",C.blue);
  card(s,"test-proof",678,346,500,164,"How the property is checked","test_full_lifecycle_and_charge_before_test compares each device's charge-complete time with its test-start time and asserts charge completion is earlier or equal.",C.gold);
  text(s,"test-total","13 automated tests cover additional workflow, capacity, movement, repeatability, and output rules.",122,558,1030,42,{size:15,color:C.muted,align:"center"});
  s.speakerNotes.text="State the safety property in plain language. It says an event that could violate the workflow—testing before charging finishes—must never occur. The controller enforces the rule in production code, and a test independently checks the event timestamps for each device. The 13 tests include other properties; this slide focuses on one representative safety invariant.";
}

// 7 — Data, method, caveats
{
  const s=baseSlide(7,"The results are generated, saved, and reproducible","The analysis uses event-level logs plus a scenario summary table and plots.");
  card(s,"files",98,198,505,165,"Data artifacts","results/scenario_comparison.csv\nPer-scenario events.csv and metrics.json\nMatplotlib plots under results/figures/",C.teal);
  card(s,"rerun",677,198,505,165,"Re-run the experiments","python -m robotic_arm_sim.experiments\n\nSeed: 345  |  Horizon: 1,440 min per run",C.blue);
  card(s,"limitations",98,404,1084,154,"How to interpret","One seed and one run per scenario; no confidence intervals. Simplified Manhattan travel. No collision, failures, rework, or maintenance model. Four-bench results are affected by stochastic service times and do not imply fewer benches are better.",C.gold);
  s.speakerNotes.text="Show the CSV as the aggregate analysis data and the PNG plots as the visual analysis. The runner can regenerate them. A fixed seed makes this exact comparison repeatable, but one run per case is not enough to claim statistical certainty. Explain the model boundaries and avoid overclaiming from the four-bench result.";
}

// 8 — Q&A
{
  const s=deck.slides.add(); s.background.fill=C.deep; shape(s,"qa-rule","rect",92,164,8,356,C.gold);
  text(s,"qa-title","Questions?",136,220,760,90,{size:44,color:C.white,bold:true});
  text(s,"qa-copy","Experiments  |  Arm bottleneck  |  Safety property  |  Assumptions",140,332,940,42,{size:17,color:"#9FD0D1"});
  text(s,"qa-footer","SSW 345  |  MILESTONE 3",72,680,420,18,{size:9,color:"#B8CBD3"});
  s.speakerNotes.text="Invite questions about the scenario design, bottleneck interpretation, or the safety property and its test.";
}

// 9 — Closing
{
  const s=deck.slides.add(); s.background.fill=C.navy; shape(s,"end-rule","rect",0,0,1280,10,C.gold);
  text(s,"end-title","Thank you",88,185,760,80,{size:44,color:C.white,bold:true});
  text(s,"end-project","Robotic Arm Digital Twin",92,285,800,44,{size:22,color:"#9FD0D1",bold:true});
  text(s,"end-summary","The experiments show how resource limits shape throughput and waiting. Verification checks that the modeled workflow follows its safety rule.",92,365,940,92,{size:18,color:"#D5E2E8"});
  text(s,"end-footer","SSW 345  |  MILESTONE 3",72,680,420,18,{size:9,color:"#B8CBD3"});
  s.speakerNotes.text="Close by connecting the three deliverables: a working simulation, measured experiments with plots, and verification of a safety property. State the main finding: high demand pushes the single arm toward full utilization and creates long waits.";
}

const BUILD=path.join(HERE,".build_milestone3"); await fs.mkdir(BUILD,{recursive:true});
const previews=path.join(BUILD,"slides"); await fs.mkdir(previews,{recursive:true});
for(const [i,slide] of deck.slides.items.entries()){const png=await deck.export({slide,format:"png",scale:1});await fs.writeFile(path.join(previews,`slide-${String(i+1).padStart(2,"0")}.png`),new Uint8Array(await png.arrayBuffer()));}
const montage=await deck.export({format:"png",montage:true});await fs.writeFile(path.join(BUILD,"montage.png"),new Uint8Array(await montage.arrayBuffer()));
const candidate=path.join(BUILD,"candidate.pptx");await (await PresentationFile.exportPptx(deck)).save(candidate);
execFileSync("C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe",[path.join(HERE,"set_chart_workbook_fonts.py"),candidate,FONT],{stdio:"inherit"});
const DELIVERABLES=path.resolve(ROOT,"..","output"); await fs.mkdir(DELIVERABLES,{recursive:true});
const internalFinal=path.join(BUILD,"Milestone_3_Presentation_HaileySlack.pptx");
const final=path.join(DELIVERABLES,"Milestone_3_Presentation_HaileySlack.pptx");
const internalReceipt=path.join(ROOT,".presentation-validation-milestone3.json");
const result=await finalizePresentation({requestedContentSlideCount:8,requiredNativeChartOwnerSlides:[4,5],requiredNativeTableOwnerSlides:[],workspaceDir:ROOT,candidatePath:candidate,finalPath:internalFinal,pythonExecutable:"C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1207-868-0_26.1207.868.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe",integrityValidatorPath:path.join(SKILL,"container_tools/inspect_presentation_package_integrity.py"),layoutValidatorPath:path.join(SKILL,"container_tools/inspect_presentation_layout_geometry.py"),layoutArgs:["--expected-slide-size-emu","12192000,6858000","--validate-bullet-geometry"],fontPolicy:{basis:"default"},verifyArtifactToolImport:true,receiptPath:internalReceipt});
await fs.copyFile(internalFinal,final);
await fs.copyFile(internalReceipt,path.join(DELIVERABLES,".presentation-validation-milestone3.json"));
await fs.rm(internalFinal);
await fs.rm(internalReceipt);
console.log(JSON.stringify({slides:deck.slides.items.length,final,result},null,2));
