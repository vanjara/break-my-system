"use strict";
const $ = id => document.getElementById(id);
let step, state, guesses;
const newRun = () => ({ sent:false, connected:false, counter:false, display:false, log:[] });
const say = s => { $("result").textContent=s; };
function draw() {
  const titles=["Direct send, counter only","Direct send without storage or retry","Shared log with independent bookmarks"];
  const steps=["Tell the counter","Break the direct send","Try a shared log"];
  $("step").textContent="Step "+step+" of 3 · "+steps[step-1];
  $("mode").textContent=titles[step-1];
  $("counter").textContent=state.counter ? "Saw #104 ready" + (step===3 ? " · read position 0" : "") : "Waiting for an update";
  $("display").textContent=step===1 ? "Not installed yet" : !state.connected ? "Offline · no update yet" : state.display ? "Saw #104 ready · read position 0" : "Online · no update received";
  $("send").disabled=state.sent;
  $("next").hidden=step!==1 || !state.sent;
  $("online").hidden=step===1 || !state.sent || state.connected;
  $("compare").hidden=step!==2 || !state.connected;
  $("predict").hidden=step===1 || state.sent;
  $("summary").hidden=step!==3 || !state.connected;
}
function begin(n) {
  step=n; state=newRun(); $("predict").reset(); draw();
  say(n===1 ? "Send a ready update from the kitchen to the counter." : n===2 ? "New run: the display is offline. Predict what it will show after it reconnects, then send the update." : "Same order, same outage. This time the kitchen writes the update to a shared log.");
  if(n!==1) $("send").focus();
}
$("send").addEventListener("click",()=>{
  if(state.sent) return;
  guesses[step]=document.querySelector('input[name="guess"]:checked')?.value ?? null;
  state.sent=true; state.counter=true;
  if(step===3)state.log.push({order:104,kind:"ready",offset:0});
  draw();
  say(step===1 ? "The counter got the update. It works while the one recipient is online." : step===2 ? "The counter got the update. The display was offline, and this send didn’t store a copy for it." : "The update is at position 0 in the log. The counter read it, and it’s still there for the display.");
  $(step===1 ? "next" : "online").focus();
});
$("online").addEventListener("click",()=>{
  if(step===1 || !state.sent || state.connected)return;
  state.connected=true; state.display=state.log.some(e=>e.order===104 && e.kind==="ready");
  draw();
  const match=guesses[step]===null ? "" : ((guesses[step]==="yes")===state.display ? "Your prediction matched. " : "The result differed from your prediction. ");
  say(match+(state.display ? "The display read the retained event from its own position and now shows #104 ready." : "The display is online again, but it missed #104. There’s nothing to read back."));
  if(step===2)$("compare").focus();
  else {$("summary").tabIndex=-1;$("summary").focus();}
});
$("next").addEventListener("click",()=>begin(2));
$("compare").addEventListener("click",()=>begin(3));
$("reset").addEventListener("click",()=>{guesses={};begin(1);$("send").focus();});
guesses={};begin(1);