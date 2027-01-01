"use strict";
const $ = id => document.getElementById(id);
const dateKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
function offsetDate(n) { const d = new Date(); d.setDate(d.getDate()+n); return dateKey(d); }
function displayDate(s) { return new Date(s+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"short"}); }
function makeId() { return Date.now().toString(36)+Math.random().toString(36).slice(2,9); }
const demo = () => [
  {id:makeId(),title:"Повторить формулы движения",subject:"Физика",due:offsetDate(0),done:false},
  {id:makeId(),title:"Решить пять задач",subject:"Математика",due:offsetDate(1),done:false},
  {id:makeId(),title:"Составить конспект главы",subject:"История",due:offsetDate(0),done:true}
];
let tasks;
try { const saved = JSON.parse(localStorage.getItem("studyflow-v1")); tasks = Array.isArray(saved) ? saved.filter(t=>t && typeof t.title==="string" && typeof t.subject==="string" && /^\d{4}-\d{2}-\d{2}$/.test(t.due)) : demo(); }
catch { tasks = demo(); }
let view = "all", proposal = [];
function save() { try { localStorage.setItem("studyflow-v1",JSON.stringify(tasks)); } catch { $("agent-status").textContent="Хранилище браузера недоступно. Изменения сохранятся до закрытия страницы."; } }
function element(tag,cls,txt) { const e=document.createElement(tag); if(cls)e.className=cls; if(txt!==undefined)e.textContent=txt; return e; }
function render() {
  const done=tasks.filter(t=>t.done).length, pct=tasks.length?Math.round(done/tasks.length*100):0;
  $("total").textContent=tasks.length; $("completed").textContent=done; $("remaining").textContent=tasks.length-done;
  $("percent").textContent=pct+"%"; $("bar").style.width=pct+"%";
  $("ring").style.background="conic-gradient(#21684f "+pct+"%, #c4d8c6 0%)";
  $("progress-title").textContent=pct===100 && tasks.length?"Все задачи выполнены":"Твой учебный прогресс";
  $("progress-text").textContent=done+" из "+tasks.length+" задач выполнено";
  const selected=$("filter").value;
  $("filter").replaceChildren(new Option("Все предметы","all"));
  [...new Set(tasks.map(t=>t.subject))].sort().forEach(s=>$("filter").add(new Option(s,s)));
  if ([...$("filter").options].some(o=>o.value===selected)) $("filter").value=selected;
  const list=$("task-list"); list.replaceChildren();
  const shown=tasks.filter(t=>(view==="all" || (view==="done"?t.done:!t.done)) && ($("filter").value==="all" || t.subject===$("filter").value)).sort((a,b)=>a.due.localeCompare(b.due));
  $("list-title").textContent=view==="done"?"Выполненные задачи":view==="todo"?"Активные задачи":"Список задач";
  if(!shown.length) list.append(element("p","empty","Здесь пока нет задач."));
  shown.forEach(t=>{
    const row=element("div","task"+(t.done?" done":""));
    const check=element("input"); check.type="checkbox"; check.checked=!!t.done; check.setAttribute("aria-label","Выполнено: "+t.title);
    check.addEventListener("change",()=>{t.done=check.checked; save(); render();});
    const info=element("div","task-info"); info.append(element("div","task-name",t.title),element("div","task-meta",t.subject+" · "+displayDate(t.due)));
    const del=element("button","remove","×"); del.setAttribute("aria-label","Удалить: "+t.title);
    del.addEventListener("click",()=>{tasks=tasks.filter(x=>x.id!==t.id);save();render();});
    row.append(check,info,del); list.append(row);
  });
}
$("date").textContent=new Date().toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"}).toUpperCase();
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>{view=b.dataset.view;document.querySelectorAll(".nav").forEach(x=>x.classList.toggle("active",x===b));render();}));
$("filter").addEventListener("change",render);
$("add").onclick=()=>{$("task-form").reset();$("due").value=offsetDate(0);$("dialog").showModal();};
$("cancel").onclick=()=>$("dialog").close();
$("task-form").onsubmit=e=>{e.preventDefault();const title=$("title").value.trim(),subject=$("subject").value.trim();if(!title||!subject)return;tasks.push({id:makeId(),title,subject,due:$("due").value,done:false});save();render();$("dialog").close();};
// Deterministic planning policy. Each day receives a phase and a concrete activity.
function planGoal(goal,days) {
  const phases=[
    ["Разобрать цель","Определи ожидаемый результат и проверь исходные знания"],
    ["Изучить основу","Разбери ключевые понятия и сделай краткий конспект"],
    ["Практиковаться","Реши упражнения и запиши вопросы"],
    ["Закрепить","Повтори сложные темы и исправь ошибки"],
    ["Проверить результат","Проведи самопроверку и подведи итоги"]
  ];
  return Array.from({length:days},(_,i)=>{
    const phase=days===1?4:Math.round(i*4/(days-1));
    const [name,detail]=phases[phase];
    return {id:makeId(),title:name+" · "+goal+" — "+detail,subject:"План агента",due:offsetDate(i),done:false};
  });
}
$("goal-form").onsubmit=e=>{
  e.preventDefault();const goal=$("goal").value.trim(),days=Number($("days").value);
  if(!goal||!Number.isInteger(days)||days<1||days>14)return;
  proposal=planGoal(goal,days); const plan=$("plan"); plan.replaceChildren(element("strong","","Предложенный план"));
  const ol=element("ol");proposal.forEach(t=>ol.append(element("li","",displayDate(t.due)+" — "+t.title)));
  plan.append(ol);$("proposal").hidden=false;$("agent-status").textContent="Проверь план перед добавлением.";
};
$("accept").onclick=()=>{tasks.push(...proposal);proposal=[];save();render();$("proposal").hidden=true;$("agent-status").textContent="План добавлен в список задач.";$("goal-form").reset();};
$("dismiss").onclick=()=>{proposal=[];$("proposal").hidden=true;$("agent-status").textContent="План закрыт.";};
let seconds=25*60, deadline=0, interval=null;
function drawClock() { $("clock").textContent=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0"); }
function pauseTimer() { if(interval!==null){clearInterval(interval);interval=null;} $("start").textContent="Старт"; }
function tick() { seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));drawClock();if(!seconds){pauseTimer();$("timer-status").textContent="Сессия завершена. Сделай перерыв!";} }
$("start").onclick=()=>{if(interval!==null){tick();pauseTimer();return;}if(!seconds)seconds=Number($("duration").value)*60;deadline=Date.now()+seconds*1000;interval=setInterval(tick,200);$("start").textContent="Пауза";$("timer-status").textContent="";};
function resetTimer(){pauseTimer();seconds=Number($("duration").value)*60;drawClock();$("timer-status").textContent="";}
$("reset").onclick=resetTimer;$("duration").onchange=resetTimer;
render();drawClock();
