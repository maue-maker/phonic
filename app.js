// Simple drag-drop using pointer events for touch + mouse
const DEFAULT_ITEMS = [
  {id:'yak', emoji:'🐂', word:'yak', cat:'Y'},
  {id:'yellow', emoji:'💛', word:'yellow', cat:'Y'},
  {id:'yoyo', emoji:'🪀', word:'yo-yo', cat:'Y'},
  {id:'yogurt', emoji:'🥣', word:'yogurt', cat:'Y'},
  {id:'whale', emoji:'🐳', word:'whale', cat:'W'},
  {id:'window', emoji:'🪟', word:'window', cat:'W'},
  {id:'wig', emoji:'🧑‍🦱', word:'wig', cat:'W'},
  {id:'watermelon', emoji:'🍉', word:'watermelon', cat:'W'},
  {id:'baby', emoji:'👶', word:'baby', cat:'-y'},
  {id:'happy', emoji:'😊', word:'happy', cat:'-y'}
];

const CARDS_EL = document.getElementById('cards');
const ZONES = Array.from(document.querySelectorAll('.zone'));
const STARS = document.getElementById('stars');
const PLACED = document.getElementById('placed');
const MSG = document.getElementById('message');
const SOUND_BTN = document.getElementById('soundToggle');
const RESET_BTN = document.getElementById('resetBtn');
const TEACHER_TOGGLE = document.getElementById('teacherToggle');

let items = [];
let soundOn = true;
let stars = 0;
let placed = 0;
let dragging = null;
let teacherMode = false;
let editTarget = null;

function load(){
  const saved = localStorage.getItem('yw_items');
  items = saved ? JSON.parse(saved) : DEFAULT_ITEMS;
  renderCards();
  updateScore(0,0);
}

function save(){
  localStorage.setItem('yw_items', JSON.stringify(items));
}

function resetGame(){
  localStorage.removeItem('yw_items');
  load();
  stars = 0; placed = 0; updateScore(stars, placed);
  MSG.textContent = '';
}

function renderCards(){
  CARDS_EL.innerHTML = '';
  items.forEach(it=>{
    const el = document.createElement('div');
    el.className = 'card';
    el.draggable = false; // use pointer
    el.dataset.id = it.id;
    el.dataset.cat = it.cat;
    el.innerHTML = `
      <div class="emoji">${it.emoji}</div>
      <div class="word">${it.word}</div>
      <button class="play">🔈 Hear</button>
    `;
    CARDS_EL.appendChild(el);

    const btn = el.querySelector('.play');
    btn.addEventListener('click', (e)=>{ e.stopPropagation(); speak(it.word); });

    // pointer drag
    el.addEventListener('pointerdown', startDrag);

    // teacher edit
    el.addEventListener('click', (e)=>{
      if(teacherMode){ openEdit(it.id); }
    });
  });
}

function speak(text){
  if(!soundOn) return;
  if('speechSynthesis' in window){
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}

function startDrag(e){
  if(e.button && e.button !== 0) return;
  dragging = e.currentTarget;
  dragging.setPointerCapture(e.pointerId);
  dragging.style.position = 'absolute';
  dragging.style.zIndex = 9999;
  moveAt(e.pageX, e.pageY);
  function moveAt(pageX, pageY){
    const rect = document.body.getBoundingClientRect();
    dragging.style.left = (pageX - rect.left - dragging.offsetWidth/2) + 'px';
    dragging.style.top = (pageY - rect.top - dragging.offsetHeight/2) + 'px';
  }
  function onPointerMove(ev){ moveAt(ev.pageX, ev.pageY); highlightZone(ev.clientX, ev.clientY); }
  function onPointerUp(ev){
    document.removeEventListener('pointermove', onPointerMove);
    dragging.releasePointerCapture(e.pointerId);
    dropAt(ev.clientX, ev.clientY);
    dragging.style.position=''; dragging.style.zIndex=''; dragging.style.left=''; dragging.style.top='';
    dragging = null;
  }
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp, {once:true});
}

function highlightZone(clientX, clientY){
  ZONES.forEach(z=>{
    const r = z.getBoundingClientRect();
    if(clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom){
      z.style.borderColor = '#5fb28c';
      z.style.background = '#e9fbf5';
    } else { z.style.borderColor = '#d6d3f2'; z.style.background='var(--zone)'; }
  });
}

function dropAt(clientX, clientY){
  let target = null;
  ZONES.forEach(z=>{ const r = z.getBoundingClientRect(); if(clientX>=r.left && clientX<=r.right && clientY>=r.top && clientY<=r.bottom){ target = z; } z.style.borderColor = '#d6d3f2'; z.style.background='var(--zone)'; });
  if(!target) return;
  const id = dragging.dataset.id;
  const it = items.find(i=>i.id===id);
  if(!it) return;
  const correct = it.cat === target.dataset.target;
  if(correct){
    stars += 1; placed += 1; updateScore(stars, placed);
    // remove the item from board
    items = items.filter(i=>i.id!==id);
    save();
    renderCards();
    MSG.textContent = 'Great!';
    flashZone(target, true);
  } else {
    MSG.textContent = 'Try again.';
    flashZone(target, false);
  }
  if(placed >= 10){ MSG.textContent = 'Level complete!'; }
}

function flashZone(zone, ok){
  zone.animate([{transform:'scale(1)'},{transform:'scale(1.03)'}],{duration:180,iterations:1});
  zone.style.background = ok ? '#dff7ec' : '#ffecec';
  setTimeout(()=>zone.style.background='var(--zone)',300);
}

function updateScore(s,p){ STARS.textContent = s; PLACED.textContent = p; }

SOUND_BTN.addEventListener('click', ()=>{ soundOn = !soundOn; SOUND_BTN.textContent = `🔊 Sound: ${soundOn? 'On':'Off'}`; });
RESET_BTN.addEventListener('click', resetGame);
TEACHER_TOGGLE.addEventListener('click', ()=>{ teacherMode = !teacherMode; TEACHER_TOGGLE.textContent = teacherMode ? 'Exit Teacher' : 'Teacher Edit'; document.body.classList.toggle('teacher', teacherMode); });

// Edit modal
const EDIT_PANEL = document.getElementById('editPanel');
const EDIT_EMOJI = document.getElementById('editEmoji');
const EDIT_WORD = document.getElementById('editWord');
const EDIT_CAT = document.getElementById('editCat');
const SAVE_EDIT = document.getElementById('saveEdit');
const CANCEL_EDIT = document.getElementById('cancelEdit');

function openEdit(id){
  const it = items.find(i=>i.id===id);
  if(!it) return;
  editTarget = it.id;
  EDIT_EMOJI.value = it.emoji;
  EDIT_WORD.value = it.word;
  EDIT_CAT.value = it.cat;
  EDIT_PANEL.classList.remove('hidden');
}
function closeEdit(){ EDIT_PANEL.classList.add('hidden'); editTarget = null; }
SAVE_EDIT.addEventListener('click', ()=>{
  const it = items.find(i=>i.id===editTarget);
  if(!it) return;
  it.emoji = EDIT_EMOJI.value || it.emoji;
  it.word = EDIT_WORD.value.trim() || it.word;
  it.cat = EDIT_CAT.value;
  save(); renderCards(); closeEdit();
});
CANCEL_EDIT.addEventListener('click', closeEdit);

// Init
load();

// Touch-friendly: allow tapping to hear
CARDS_EL.addEventListener('click', (e)=>{
  const card = e.target.closest('.card');
  if(card && !teacherMode){ const id = card.dataset.id; const it = items.find(i=>i.id===id); if(it) speak(it.word); }
});

// Make sure placed/stars reflect removed saved items if resumed
placed = DEFAULT_ITEMS.length - items.length; stars = 0; updateScore(stars, placed);
