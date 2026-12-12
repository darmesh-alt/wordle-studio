// WORDLE STUDIO — self-contained game logic (no external dictionary fetch required)
const WORDS = [
"about","above","abuse","actor","acute","admit","adopt","adult","after","again","agent","agree","ahead","alarm","album","alert","alien","align","alike","alive","allow","alone","along","alter","among","angel","anger","angle","angry","apart","apple","apply","arena","argue","arise","array","aside","asset","audio","avoid","award","aware","badly","baker","bases","basic","beach","began","begin","being","below","bench","birth","black","blame","blank","blast","blend","bless","blind","block","blood","board","boost","booth","bound","brain","brand","brave","bread","break","breed","brief","bring","broad","broke","brown","build","built","buyer","cable","carry","catch","cause","chain","chair","chaos","charm","chart","chase","cheap","check","chest","chief","child","china","civil","claim","class","clean","clear","clerk","click","clock","close","cloud","coach","coast","could","count","court","cover","craft","crash","cream","crime","cross","crowd","crown","curve","cycle","daily","dance","dated","dealt","death","debut","delay","depth","doing","doubt","dozen","draft","drama","drawn","dream","dress","drink","drive","drove","dying","eager","early","earth","eight","elite","empty","enemy","enjoy","enter","entry","equal","error","essay","event","every","exact","exist","extra","faith","false","fault","fiber","field","fifth","fifty","fight","final","first","fixed","flash","fleet","floor","fluid","focus","force","forth","forty","forum","found","frame","frank","fraud","fresh","front","fruit","fully","funny","giant","given","glass","globe","going","grace","grade","grand","grant","grass","great","green","gross","group","grown","guard","guess","guest","guide","happy","heart","heavy","hello","hence","horse","hotel","house","human","ideal","image","index","inner","input","issue","joint","judge","known","label","large","laser","later","laugh","layer","learn","least","leave","legal","lemon","level","light","limit","local","logic","loose","lower","lucky","lunch","magic","major","maker","march","match","maybe","mayor","media","metal","might","minor","minus","mixed","model","money","month","moral","motor","mount","mouse","mouth","movie","music","needs","never","newly","night","noise","north","noted","novel","nurse","occur","ocean","offer","often","order","other","ought","paint","panel","paper","party","peace","phase","phone","photo","piece","pilot","pitch","place","plain","plane","plant","plate","point","pound","power","press","price","pride","prime","print","prior","prize","proof","proud","prove","queen","quick","quiet","quite","radio","raise","range","rapid","ratio","reach","react","ready","refer","right","rival","river","robot","rough","round","route","royal","rural","scale","scene","scope","score","sense","serve","seven","shall","shape","share","sharp","sheet","shelf","shell","shift","shine","shirt","shock","shoot","short","shown","sight","since","skill","sleep","slice","slide","small","smart","smile","smoke","solid","solve","sorry","sound","south","space","spare","speak","speed","spend","spent","split","spoke","sport","staff","stage","stake","stand","start","state","steam","steel","stick","still","stock","stone","stood","store","storm","story","strip","stuck","study","stuff","style","sugar","suite","super","sweet","table","taken","taste","teach","teeth","thank","their","theme","there","these","thick","thing","think","third","those","three","throw","tight","title","today","topic","total","touch","tough","tower","track","trade","train","treat","trend","trial","tried","tries","truck","truly","trust","truth","twice","under","union","unity","until","upper","upset","urban","usage","usual","value","video","virus","visit","vital","voice","waste","watch","water","wheel","where","which","while","white","whole","whose","woman","women","world","worry","worse","worst","worth","would","write","wrong","wrote","young","youth"
].map(w => w.toUpperCase());

// Curated answers stay unchanged; Alpha expands the list of accepted guesses.
let acceptedWords = new Set(WORDS);
async function loadDictionary() {
  const sources = ["./words_alpha.txt", "https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt"];
  for (const source of sources) {
    try {
      const response = await fetch(source);
      if (!response.ok) continue;
      const raw = await response.text();
      const imported = raw.split(/\r?\n/)
        .map(word => word.trim().toUpperCase())
        .filter(word => /^[A-Z]{5}$/.test(word));
      if (imported.length) {
        imported.forEach(word => acceptedWords.add(word));
        $("message").textContent = `Dictionary ready · ${acceptedWords.size.toLocaleString()} accepted words.`;
        return;
      }
    } catch (error) {
      // Try the next source; the built-in list remains available as a fallback.
    }
  }
  $("message").textContent = "Using the built-in word list. Alpha dictionary could not be loaded.";
}

const $ = id => document.getElementById(id);
const MAX_TRIES = 6, WORD_LEN = 5, TIME_LIMIT = 90;
const KEY_ROWS = ["QWERTYUIOP","ASDFGHJKL","ZXCVBNM"];
const ACHIEVEMENTS = [
  ["first_win","First bloom","Win your first game."],
  ["three_wins","On a roll","Win three games."],
  ["five_streak","Unbroken","Reach a five-game streak."],
  ["quick_win","Quick thinker","Win Time Attack."],
  ["daily_win","Daily ritual","Complete the Daily Challenge."],
  ["perfect","Perfect form","Win in one or two guesses."]
];
let mode = "classic", answer = "", currentGuess = "", row = 0, gameOver = false;
let board = [], keyStates = {}, startTime = null, timerId = null, secondsLeft = TIME_LIMIT;
let soundOn = true, duelPlayer = 1, duelScores = [0,0], duelWords = [];
let lastResultText = "";

const defaultStats = () => ({ played:0,wins:0,currentStreak:0,bestStreak:0,distribution:[0,0,0,0,0,0],achievements:[],dailyWins:[],lastDaily:"" });
let stats = loadStats();

function loadStats() {
  try { return {...defaultStats(), ...JSON.parse(localStorage.getItem("wordleStudioStats") || "{}")}; }
  catch { return defaultStats(); }
}
function saveStats() { localStorage.setItem("wordleStudioStats", JSON.stringify(stats)); updateStatsUI(); }
function updateStatsUI() {
  const rate = stats.played ? Math.round(stats.wins / stats.played * 100) : 0;
  $("statPlayed").textContent = stats.played;
  $("statWin").textContent = rate + "%";
  $("statStreak").textContent = stats.currentStreak;
  $("modalPlayed").textContent = stats.played;
  $("modalWin").textContent = rate + "%";
  $("modalCurrent").textContent = stats.currentStreak;
  $("modalBest").textContent = stats.bestStreak;
}
function todayKey() { return new Date().toISOString().slice(0,10); }
function hashDate(str) { let h=2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h,16777619); } return Math.abs(h); }
function chooseAnswer() {
  if (mode === "daily") return WORDS[hashDate(todayKey()) % WORDS.length];
  return WORDS[Math.floor(Math.random() * WORDS.length)];
}
function startGame() {
  clearInterval(timerId); timerId = null; startTime = null; secondsLeft = TIME_LIMIT;
  row = 0; currentGuess = ""; gameOver = false; keyStates = {}; board = [];
  if (mode === "battle") {
    duelPlayer = 1; duelScores = [0,0]; duelWords = [chooseRandomWord(), chooseRandomWord()];
    answer = duelWords[0];
  } else answer = chooseAnswer();
  $("timer").textContent = mode === "time" ? "01:30" : "00:00";
  $("modeLabel").textContent = ({classic:"CLASSIC MODE",daily:"DAILY CHALLENGE",time:"TIME ATTACK",battle:"LOCAL DUEL"})[mode];
  $("modeHint").textContent = ({classic:"Six guesses. One hidden word.",daily:"One shared word for everyone today.",time:"Solve as many as you can in 90 seconds.",battle:"Two players. One device. Take turns."})[mode];
  $("message").textContent = mode === "battle" ? "Player 1, you're up." : "Make your first guess.";
  $("attemptCount").textContent = "01 / 06";
  renderBoard(); renderKeyboard(); setActiveMode(); hideModal("resultModal");
}
function chooseRandomWord() { return WORDS[Math.floor(Math.random()*WORDS.length)]; }
function renderBoard() {
  const el = $("board"); el.innerHTML = "";
  for (let r=0;r<MAX_TRIES;r++) {
    board[r] = [];
    for (let c=0;c<WORD_LEN;c++) {
      const tile = document.createElement("div"); tile.className="tile"; tile.setAttribute("aria-label",`Row ${r+1}, letter ${c+1}`);
      el.appendChild(tile); board[r][c]=tile;
    }
  }
}
function renderKeyboard() {
  const el=$("keyboard"); el.innerHTML="";
  KEY_ROWS.forEach((letters,index)=>{
    const line=document.createElement("div"); line.className="key-row";
    if(index===2) addKey(line,"ENTER","wide",submitGuess);
    [...letters].forEach(ch=>addKey(line,ch,"",()=>addLetter(ch)));
    if(index===2) addKey(line,"⌫","wide",deleteLetter);
    el.appendChild(line);
  });
  applyKeyStates();
}
function addKey(parent,label,extra,fn) {
  const b=document.createElement("button"); b.className="key "+extra; b.textContent=label; b.type="button";
  b.addEventListener("click",fn); parent.appendChild(b);
}
function setActiveMode() { document.querySelectorAll(".mode-tab").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode)); }
function addLetter(ch) {
  if(gameOver || currentGuess.length>=WORD_LEN) return;
  if(!startTime) { startTime=Date.now(); if(mode==="time") startTimer(); }
  currentGuess+=ch; updateCurrentRow(); sound("tap");
}
function deleteLetter() { if(gameOver || !currentGuess.length) return; currentGuess=currentGuess.slice(0,-1); updateCurrentRow(); sound("tap"); }
function updateCurrentRow() {
  for(let c=0;c<WORD_LEN;c++){ const t=board[row][c]; t.textContent=currentGuess[c]||""; t.classList.toggle("filled",!!currentGuess[c]); }
}
function submitGuess() {
  if(gameOver) return;
  if(currentGuess.length!==WORD_LEN) return toast("Add five letters first.");
  if(!acceptedWords.has(currentGuess)) { shakeRow(); toast("That word isn't in this studio dictionary."); sound("bad"); return; }
  revealGuess(currentGuess,answer);
}
function revealGuess(guess,target) {
  const result=scoreGuess(guess,target);
  result.forEach((status,i)=>{
    const tile=board[row][i]; tile.classList.remove("filled"); tile.classList.add("reveal");
    setTimeout(()=>{ tile.classList.add(status); updateKey(guess[i],status); sound(status==="correct"?"good":"tap"); },i*260+180);
  });
  const submitted=guess; currentGuess="";
  setTimeout(()=>{
    if(submitted===target) finishRound(true);
    else if(row===MAX_TRIES-1) finishRound(false);
    else { row++; $("attemptCount").textContent=String(row+1).padStart(2,"0")+" / 06"; $("message").textContent="Good. Keep going."; }
  }, WORD_LEN*260+360);
}
function scoreGuess(guess,target) {
  const out=Array(WORD_LEN).fill("absent"), remaining={};
  for(let i=0;i<WORD_LEN;i++) if(guess[i]===target[i]) out[i]="correct"; else remaining[target[i]]=(remaining[target[i]]||0)+1;
  for(let i=0;i<WORD_LEN;i++) if(out[i]!=="correct" && remaining[guess[i]]>0){out[i]="present";remaining[guess[i]]--;}
  return out;
}
function updateKey(letter,status) {
  const rank={absent:1,present:2,correct:3};
  if(!keyStates[letter] || rank[status]>rank[keyStates[letter]]) keyStates[letter]=status;
  applyKeyStates();
}
function applyKeyStates() {
  document.querySelectorAll(".key").forEach(k=>{ if(k.textContent.length===1 && keyStates[k.textContent]) k.classList.add(keyStates[k.textContent]); });
}
function shakeRow() { board[row].forEach(t=>{t.classList.add("shake");setTimeout(()=>t.classList.remove("shake"),400);}); }
function startTimer() {
  timerId=setInterval(()=>{
    secondsLeft--; $("timer").textContent=`00:${String(secondsLeft).padStart(2,"0")}`;
    if(secondsLeft<=0){ clearInterval(timerId); finishRound(false,true); }
  },1000);
}
function finishRound(won,timedOut=false) {
  if(gameOver) return;
  gameOver=true; clearInterval(timerId); timerId=null;
  if(mode==="battle") {
    if(won) duelScores[duelPlayer-1]++;
    showDuelResult(won);
    return;
  }
  const attempts=row+1;
  if(mode!=="daily" || !stats.dailyWins.includes(todayKey())) {
    stats.played++;
    if(won){ stats.wins++; stats.currentStreak++; stats.bestStreak=Math.max(stats.bestStreak,stats.currentStreak); stats.distribution[attempts-1]++; }
    else stats.currentStreak=0;
  }
  if(won) {
    unlock("first_win");
    if(stats.wins>=3) unlock("three_wins");
    if(stats.currentStreak>=5) unlock("five_streak");
    if(attempts<=2) unlock("perfect");
    if(mode==="time") unlock("quick_win");
    if(mode==="daily") { unlock("daily_win"); stats.dailyWins.push(todayKey()); }
  }
  saveStats();
  $("message").textContent=won?"You found it. Lovely work.":timedOut?"Time is up.":"The word was "+answer+".";
  const title=won?["Beautifully done.","A lovely solve.","Wordsmith moment."][Math.floor(Math.random()*3)]:"A new word awaits.";
  $("resultTitle").textContent=won?title:"Not this time.";
  $("resultEyebrow").textContent=mode==="daily"?"DAILY CHALLENGE":mode==="time"?"TIME ATTACK":"ROUND COMPLETE";
  $("resultText").textContent=won?`You solved it in ${attempts} ${attempts===1?"guess":"guesses"}. Keep that little win.`:timedOut?"The clock ran out. Take a breath and try another round.":"Every guess is practice. Come back for another.";
  $("resultWord").textContent=answer;
  lastResultText=`Wordle Studio ${won?"✓":"×"}\\n${mode.toUpperCase()} · ${attempts}/6\\n${board.map((r,i)=>i<attempts?r.map(t=>t.classList.contains("correct")?"🟩":t.classList.contains("present")?"🟨":"⬜").join(""):"").filter(Boolean).join("\\n")}`;
  setTimeout(()=>showModal("resultModal"),350);
}
function showDuelResult(won) {
  if(duelPlayer===1) {
    $("message").textContent=`Player 1 ${won?"got it!":"missed it."} Pass the device to Player 2.`;
    $("resultTitle").textContent="Switch players";
    $("resultEyebrow").textContent="LOCAL DUEL";
    $("resultText").textContent=`Player 1 score: ${duelScores[0]}. Player 2, get ready for your word.`;
    $("resultWord").textContent=answer;
    $("resultNewGame").textContent="Player 2, play";
    $("shareResult").style.display="none";
    showModal("resultModal");
    $("resultNewGame").onclick=()=>{
      hideModal("resultModal"); duelPlayer=2; answer=duelWords[1]; row=0; currentGuess="";gameOver=false;keyStates={};startTime=null;
      $("message").textContent="Player 2, you're up."; $("attemptCount").textContent="01 / 06"; renderBoard();renderKeyboard();
    };
  } else {
    $("resultTitle").textContent=duelScores[0]===duelScores[1]?"It's a tie!":duelScores[0]>duelScores[1]?"Player 1 wins!":"Player 2 wins!";
    $("resultEyebrow").textContent="DUEL COMPLETE";
    $("resultText").textContent=`Final score — Player 1: ${duelScores[0]} · Player 2: ${duelScores[1]}.`;
    $("resultWord").textContent="WELL PLAYED";
    $("resultNewGame").textContent="New duel"; $("shareResult").style.display="";
    $("resultNewGame").onclick=()=>{ $("resultNewGame").onclick=null; startGame(); };
    showModal("resultModal");
  }
}
function unlock(id) { if(!stats.achievements.includes(id)){stats.achievements.push(id);toast("Achievement unlocked!");} }
function showStats() {
  updateStatsUI();
  $("distribution").innerHTML="";
  const max=Math.max(1,...stats.distribution);
  stats.distribution.forEach((n,i)=>{
    const line=document.createElement("div");line.className="dist-row";
    line.innerHTML=`<span>${i+1}</span><div class="dist-bar" style="width:${Math.max(25,n/max*100)}%">${n}</div>`;
    $("distribution").appendChild(line);
  });
  $("achievements").innerHTML="";
  ACHIEVEMENTS.forEach(([id,name,desc])=>{
    const item=document.createElement("div");item.className="achievement "+(stats.achievements.includes(id)?"unlocked":"");
    item.innerHTML=`<b>${stats.achievements.includes(id)?"✦ ":"○ "}${name}</b>${desc}`;
    $("achievements").appendChild(item);
  });
  showModal("statsModal");
}
function showModal(id){$(id).hidden=false;}
function hideModal(id){$(id).hidden=true;}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("show"),1900);}
function sound(type) {
  if(!soundOn) return;
  try {
    const ctx=new (window.AudioContext||window.webkitAudioContext)(), osc=ctx.createOscillator(), gain=ctx.createGain();
    const freq={tap:380,good:660,bad:170}[type]||380;
    osc.frequency.value=freq; osc.type="sine"; gain.gain.setValueAtTime(.045,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.09);
    osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.1);osc.onended=()=>ctx.close();
  } catch {}
}
function setMode(next) {
  if(mode==="daily" && next==="daily" && stats.dailyWins.includes(todayKey())) { toast("You have completed today's challenge."); }
  mode=next; $("shareResult").style.display=""; $("resultNewGame").textContent="Play again"; $("resultNewGame").onclick=null; startGame();
  if(mode==="daily" && stats.dailyWins.includes(todayKey())) $("message").textContent="Today's challenge is complete. Come back tomorrow.";
}
function resetStatistics() {
  if(!confirm("Reset all Wordle Studio statistics and achievements?")) return;
  stats=defaultStats();saveStats();showStats();toast("Statistics reset.");
}
function handlePhysicalKey(e) {
  if(!$("resultModal").hidden || !$("statsModal").hidden || !$("helpModal").hidden) return;
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  if(e.key==="Enter"){e.preventDefault();submitGuess();}
  else if(e.key==="Backspace"){e.preventDefault();deleteLetter();}
  else if(/^[a-zA-Z]$/.test(e.key)) addLetter(e.key.toUpperCase());
}
document.addEventListener("keydown",handlePhysicalKey);
document.querySelectorAll(".mode-tab").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
$("newGame").addEventListener("click",()=>startGame());
$("resultNewGame").addEventListener("click",()=>{ $("resultNewGame").onclick=null; startGame(); });
$("statsOpen").addEventListener("click",showStats); $("viewStats").addEventListener("click",showStats);
$("helpOpen").addEventListener("click",()=>showModal("helpModal"));
$("soundToggle").addEventListener("click",()=>{soundOn=!soundOn;$("soundToggle").textContent=soundOn?"♫":"♩";toast(soundOn?"Sound on":"Sound off");});
$("shareResult").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(lastResultText);toast("Result copied.");}catch{toast("Clipboard unavailable in this browser.");}});
$("resetStats").addEventListener("click",resetStatistics);
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>hideModal(b.dataset.close)));
document.querySelectorAll(".modal-backdrop").forEach(back=>back.addEventListener("click",e=>{if(e.target===back)back.hidden=true;}));
loadDictionary().finally(() => { startGame(); updateStatsUI(); });
