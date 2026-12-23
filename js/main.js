(() => {
'use strict';
const $ = id => document.getElementById(id);
const SAVE_KEY = 'etoile-academy-rebuild-save-v1';
const ACTIVE_IDOL_KEY = SAVE_KEY + '-active-idol';
const idolSaveKey = idol => SAVE_KEY + '-idol-' + idol;
const SOUND_KEY = 'etoile-academy-sfx';
const FAIRY_META_KEY = SAVE_KEY + '-fairy-meta';
const DAILY_RIVAL_TARGETS = [190,250,305,545,585,615,630];
const FESTIVAL_RIVAL_TARGET = 1085;
const LIVE_TURN_TYPES = ['vocal','dance','charm'];
const festivalTurnCount = 12;
const STAMINA_MAX=3, STAMINA_INTERVAL=30*60*1000;
const TRAINING_STAMINA_BASE=80, LESSON_STAMINA_COST=12, LIVE_CARD_STAMINA_COST=5, TURN_SKIP_STAMINA_RECOVERY=10, REST_STAMINA_RECOVERY=20, STREAM_STAMINA_RECOVERY=8, STORY_STAMINA_RECOVERY=6;
const PLAYABLE_IDOLS = ['mirai','reika','komugi'];
const liveTurnType = (turn, sequence) => sequence?.[turn] || LIVE_TURN_TYPES[turn % LIVE_TURN_TYPES.length];
function createLiveTurnSequence(count){const result=[];while(result.length<count){const cycle=[...LIVE_TURN_TYPES];for(let i=cycle.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cycle[i],cycle[j]]=[cycle[j],cycle[i]];}result.push(...cycle);}return result.slice(0,count);}
function createFinalTurnSequence(stats,special){const keys=['vocal','dance','charm'],weights=keys.map(k=>Math.max(1,Number(stats?.[k])||0)),target=Object.fromEntries(keys.map(k=>[k,3])),counts={vocal:0,dance:0,charm:0},result=[];const draw=()=>{const total=weights.reduce((n,w)=>n+w,0);let r=Math.random()*total;for(let i=0;i<keys.length;i++){r-=weights[i];if(r<0)return keys[i];}return keys[keys.length-1];};for(let i=0;i<11;i++){const k=draw();result.push(k);counts[k]++;}for(const k of keys){while(counts[k]<target[k]){const donors=keys.filter(d=>counts[d]>target[d]);if(!donors.length)break;const donor=donors[Math.floor(Math.random()*donors.length)],indices=result.map((v,i)=>v===donor?i:-1).filter(i=>i>=0),index=indices[Math.floor(Math.random()*indices.length)];result[index]=k;counts[donor]--;counts[k]++;}}return shuffle(result).concat(special);}
function recoverStamina(){if(!state)return;const now=Date.now();state.stamina=Math.max(0,Math.min(STAMINA_MAX,Number(state.stamina)||0));state.staminaUpdatedAt=Number(state.staminaUpdatedAt)||now;if(state.stamina<STAMINA_MAX){const recovered=Math.floor((now-state.staminaUpdatedAt)/STAMINA_INTERVAL);if(recovered>0){state.stamina=Math.min(STAMINA_MAX,state.stamina+recovered);state.staminaUpdatedAt=state.stamina>=STAMINA_MAX?now:state.staminaUpdatedAt+recovered*STAMINA_INTERVAL;}}else state.staminaUpdatedAt=now;}
function staminaLabel(){recoverStamina();if(state.stamina>=STAMINA_MAX)return '全回復';const mins=Math.max(0,Math.ceil((STAMINA_INTERVAL-(Date.now()-state.staminaUpdatedAt))/60000));return '次の回復まで '+Math.floor(mins/60)+'時間'+String(mins%60).padStart(2,'0')+'分';}
function trainingStaminaMax(target=state){const level=Math.max(1,Number(target?.fairyLevel)||getFairyMeta().level||1);return TRAINING_STAMINA_BASE+Math.min(20,(level-1)*2)+Math.max(0,Number(target?.trainingStaminaBonus)||0);}
function recoverTrainingStamina(amount){if(!state)return 0;const before=Number(state.trainingStamina)||0;state.trainingStamina=Math.min(trainingStaminaMax(),before+Math.max(0,Number(amount)||0));return state.trainingStamina-before;}
function spendTrainingStamina(amount){if(!state||(Number(state.trainingStamina)||0)<amount)return false;state.trainingStamina-=amount;return true;}
function hasEquippedSignature(id=state?.idol){return !!id&&state?.equipped===initialCostumeByIdol[id];}
const LIVE_TURN_LABELS = {vocal:'ボーカル',dance:'ダンス',charm:'ビジュアル'};
const LIVE_CARD_LABELS = {vocal:'ボーカル',dance:'ダンス',charm:'ビジュアル'};
const HOME_IDOL_KEY = SAVE_KEY + '-home-idol';
let preparation = { idol: 'mirai', item: 'vocal', costume: 'uniform' };
function getFairyMeta(){try{const raw=JSON.parse(localStorage.getItem(FAIRY_META_KEY)||'{}');const xp=Math.max(0,Number(raw.xp)||0);return {xp,level:Math.max(1,Math.min(30,1+Math.floor(xp/50))) };}catch(e){return {xp:0,level:1};}}
function saveFairyMeta(meta){const xp=Math.max(0,Number(meta?.xp)||0);const value={xp,level:Math.max(1,Math.min(30,1+Math.floor(xp/50)))};try{localStorage.setItem(FAIRY_META_KEY,JSON.stringify(value));}catch(e){}return value;}
const idols = {
 mirai:{name:'星降 未来',emoji:'🍒',grade:1,unit:'トリコロール・パレット',song:'歌',costume:'淡恋チェリー',role:'明るく自然体で親しみやすい。責任感が強く、期待に応えようと頑張るアイドル。',special:'vocal',voice:'「私にできることなら、なんでも頑張るよ！」'},
 reika:{name:'如月 麗華',emoji:'🦋',grade:1,unit:'トリコロール・パレット',song:'表現',costume:'蝶の舞',role:'真面目で素直。向上心があり、丁寧で落ち着いた話し方をするアイドル。',special:'charm',voice:'「まだ自信はありません。でも、挑戦してみたいんです。」'},
 komugi:{name:'日高 こむぎ',emoji:'🌻',grade:1,unit:'トリコロール・パレット',song:'ダンス',costume:'輝く向日葵ワンピース',role:'明るく元気いっぱいで天真爛漫。失敗しても何度でも挑戦するアイドル。',special:'dance',voice:'「ねえねえ！一緒に練習しよーっ！」'},
 meru:{name:'夢見 める',emoji:'🎀',grade:1,unit:'夢掛ロゼッタ',song:'表現',costume:'お姫様の原石',role:'可愛いものが好き。アイドルとしての自分と素の自分とのギャップに悩んでいる。',special:'charm',voice:'「みんなに、めるの可愛いところをいっぱい見てほしいな♡」'},
 tsukiyo:{name:'願掛 月夜',emoji:'🌸',grade:1,unit:'夢掛ロゼッタ',song:'歌',costume:'願いをのせる羽衣',role:'聖人のように優しく穏やかで丁寧。笑顔のまま、無自覚に怖いことを言う。',special:'vocal',voice:'「私にできることがあれば、いつでも言ってくださいね。」'},
 arashi:{name:'朝比奈 嵐',emoji:'📢',grade:1,unit:'Amorphous',song:'ダンス',costume:'ダンス・アンド・シング！',role:'社交的で豪快な自信家。高笑いし、相手の実力も認める。',special:'vocal',voice:'「はーっはっはっは！私の勝ちだ！貴様のパフォーマンスも素晴らしかったがな！」'},
 setsuna:{name:'夜永 セツナ',emoji:'💫',grade:1,unit:'Amorphous',song:'歌',costume:'指先で弾けて、歌。',role:'極端に内向的で人見知り。短く控えめな返事で、信頼すると少しずつ心を開く。',special:'dance',voice:'「……あ、えっと。よろしくお願いします。」'},
 shinoha:{name:'広瀬 しのは',emoji:'🫧',grade:2,unit:'放課後メソッド',song:'歌',costume:'ゆるゆる〜ふわふわ〜',role:'マイペースで少し不思議。ゆっくり自然体に話し、感情表現は控えめ。',special:'vocal',voice:'「……あれ、もう始まってた？」'},
 ramu:{name:'千愛 らむ',emoji:'🫖',grade:2,unit:'放課後メソッド',song:'表現',costume:'気高く舞えドレス',role:'余裕のある上品なお嬢様口調。計算高く、現実的な視点を持つ。',special:'charm',voice:'「ごきげんよう！ 本日もよろしくお願いいたしますわ！」'},
 shion:{name:'束田 紫音',emoji:'🪻',grade:2,unit:'ソロ活動',song:'ダンス',costume:'うっかりラベンダーステップ',role:'明るくリアクションが大きい。忘れ物や独特な発想が多く、仲間思い。',special:'dance',voice:'「えっ！？ うわ忘れ物したかも！」'},
 arisu:{name:'猫宮 有栖',emoji:'🍊',grade:3,unit:'放課後メソッド',song:'ダンス',costume:'あんたの味方やで！',role:'柔らかい関西弁で話す、明るく面倒見のいいお姉さん。',special:'dance',voice:'「困ったときはお姉さんに任せとき！」'},
 yuri:{name:'日暮 揺',emoji:'🦢',grade:3,unit:'Elysian',song:'表現',costume:'今夜は一緒に',role:'ふわふわと柔らかく、大人っぽい余裕と距離感で自然に甘やかすお姉さん。',special:'charm',voice:'「ふふ、ゆっくりでいいのよ。急がなくても大丈夫。」'},
 haruka:{name:'星降 遥',emoji:'🗝️',grade:3,unit:'Elysian',song:'歌',costume:'Sweetest Secret',role:'落ち着きと自信のある圧倒的実力者。普段は優しいが勝負には妥協しない。',special:'vocal',voice:'「努力した時間は裏切らない。けれど、努力しただけで勝てるほど甘くもないわ。」'}
};
function idolPortrait(id, extra=''){const x=idols[id];return ['mirai','reika','komugi'].includes(id)?'<span class="idol-portrait-sprite portrait-'+id+' '+extra+'" role="img" aria-label="'+(x?.name||id)+'"></span>':'<span class="idol-portrait-fallback '+extra+'" role="img" aria-label="'+(x?.name||id)+'">'+(x?.emoji||'✦')+'</span>';}
const initialCostumeByIdol = {mirai:'starter-mirai',reika:'starter-reika',komugi:'starter-komugi'};
const costumes = [
 {id:'uniform',name:'はじまりの制服',emoji:'🎀',rarity:'N',desc:'基本の衣装。どんな一日にも似合う。',bonus:0},
 {id:'starter-mirai',name:'淡恋チェリー',emoji:'🍒',rarity:'SSR',desc:'オーディション開始時、ボーカルスキルカードの獲得点 +5。さらにボーカルターン開始時、手札のボーカルスキルカードの獲得点 +5（2回まで）。上昇は永続。',bonus:0,owner:'mirai'},
 {id:'starter-reika',name:'蝶の舞',emoji:'🦋',rarity:'SSR',desc:'ビジュアルターンに「完璧主義」を手札へ生成。基礎15点、30%でさらに+5点。使用数+1。1回だけ。',bonus:0,owner:'reika'},
 {id:'starter-komugi',name:'輝く向日葵ワンピース',emoji:'🌻',rarity:'SSR',desc:'毎ターン開始時、ダンススキルカードの獲得点 +2（累計+20まで）。最終ターンはさらに +2。',bonus:0,owner:'komugi'},
 {id:'starlight',name:'スターライト',emoji:'🌟',rarity:'R',desc:'歌の評価が少し上がるステージ衣装。',bonus:2},
 {id:'moon',name:'ムーンリット',emoji:'🌙',rarity:'SR',desc:'集中力が増す夜色の衣装。',bonus:4},
 {id:'crown',name:'プリズムクラウン',emoji:'👑',rarity:'SSR',desc:'大舞台で伝説を作る特別な衣装。',bonus:7},
 {id:'bloom',name:'ブルームドレス',emoji:'🌸',rarity:'SR',desc:'ファンの心をつかむ華やかなドレス。',bonus:4},
 {id:'neon',name:'ネオンビート',emoji:'💜',rarity:'R',desc:'ダンスの勢いを引き出す衣装。',bonus:2}
];
const eventPool = [
 {icon:'📱',title:'謎の匿名メッセージ',body:'「オーディションのセンターは、あなたじゃない方がいい」知らないアカウントから届いた。どうする？',choices:[['仲間に相談する','bond',3,'ひとりで抱えないことにした。仲間との信頼が深まった。'],['練習で見返す','vocal',3,'悔しさを練習にぶつけた。歌唱力が伸びた。'],['送り主を探る','charm',2,'冷静に情報を集めた。表現力が磨かれた。']]},
 {icon:'🎤',title:'突然の代役オファー',body:'先輩が体調不良で、校内ステージの代役が必要らしい。準備時間はほとんどない。',choices:[['勇気を出して引き受ける','fans',12,'急きょステージに立った。新しいファンが増えた！'],['仲間と一緒なら、と提案','bond',4,'仲間と一緒に挑戦することに。絆が強まった。'],['今回は見送って練習する','dance',3,'基礎を固める時間にした。ダンスが上達。']]},
 {icon:'☕',title:'ライバルの意外な一面',body:'ライバルの凛音が、誰もいない練習室で何度も同じ振りを練習していた。声をかける？',choices:[['アドバイスを交換する','bond',3,'互いの努力を認め合った。絆が少し深まった。'],['勝負を申し込む','fans',8,'次のステージで勝負する約束をした。気合が入る！'],['静かに自分の練習へ','charm',2,'相手の努力に刺激を受けた。表現力が上がった。']]},
 {icon:'🌧️',title:'雨の日の帰り道',body:'練習帰り、落ち込んでいる後輩を見かけた。予定より帰りが遅くなりそう。',choices:[['話を聞いてあげる','bond',4,'誰かを支えることも、アイドルの大切な仕事。絆が深まった。'],['一緒にダンスを練習','dance',3,'雨音に合わせてステップを踏んだ。ダンスが上達！'],['励ましの歌を贈る','vocal',3,'歌に気持ちを込めた。歌唱力が上がった。']]},
 {icon:'📸',title:'バズるチャンス！',body:'あなたの練習動画が少し話題に。今なら発信次第で注目を集められそう。',choices:[['歌のワンフレーズを投稿','fans',15,'動画が広がり、ファンが増えた！'],['仲間との裏側を投稿','bond',3,'飾らない姿が好評。仲間との絆も深まった。'],['次の完成度を優先する','charm',3,'焦らず作品を磨くことにした。表現力が上がった。']]},
 {icon:'🧁',title:'差し入れ争奪戦',body:'練習室に限定スイーツが届いた。最後のひとつをめぐって仲間と目が合う。',choices:[['半分こしよう','bond',4,'分け合ったおいしさで、場が和んだ。絆が深まった。'],['早食い勝負をする','fans',5,'なぜか見ていた後輩にウケた。ファンが少し増えた。'],['糖分を補給して練習','vocal',2,'元気を取り戻した。歌唱力が上がった。']]},
 {icon:'📰',title:'根も葉もないうわさ',body:'校内掲示板に、あなたについての妙なうわさが書かれている。',choices:[['事実を落ち着いて説明','charm',3,'誠実な対応で誤解が解けた。表現力が上がった。'],['仲間に支えてもらう','bond',4,'味方がいると実感できた。絆が深まった。'],['ステージで実力を示す','fans',10,'パフォーマンスで空気を変えた。ファンが増えた！']]}
];
let developerMode=sessionStorage.getItem('etoile-academy-dev-mode')==='on';
const DEV_SAVE_KEY=SAVE_KEY+'-developer-test';
const DEV_MISSION_KEY='etoile-academy-missions-developer-test-v1';
const DEV_HOME_IDOL_KEY=HOME_IDOL_KEY+'-developer-test';
let state;
let closetSort='default';
let pendingEvent = null;
let battle = null;
let toastTimer;
function freshState(name='ルミ', idol='mirai') {
 const fairyMeta=getFairyMeta(),fairyBonus=fairyMeta.level-1;
 const stats={vocal:12+fairyBonus,dance:12+fairyBonus,charm:12+fairyBonus,bond:10};
 const starter=initialCostumeByIdol[idol]||'starter-mirai';
 const fresh={name:name||'ルミ',idol,fairyName:name||'ルミ',fairyLevel:fairyMeta.level,fairyXp:fairyMeta.xp,skillUses:{reika:0},prologueSeen:false,productionActive:false,stamina:3,staminaUpdatedAt:Date.now(),trainingStamina:TRAINING_STAMINA_BASE+Math.min(20,fairyBonus*2),trainingStaminaBonus:0,prepPoints:0,ownedSkillCards:[],prepItems:[],restUsedDays:[],weekLessonSchedule:[],day:1,stats,fans:0,jewels:100,money:500,tickets:1,costumeCoins:0,lessonLevels:{vocal:1,dance:1,charm:1},runCount:0,actions:4,doneActions:[],sessionStarted:false,lessonIndex:0,lessonPhase:'lesson',lessonSchedule:[],supportHand:[],storyIndex:0,storySeen:[],logs:[],eventDays:[],closet:['uniform'],equipped:'uniform',pendingStarter:starter,ending:false,won:false,liveAttempted:false,liveScore:0,sfx:localStorage.getItem(SOUND_KEY)!=='off'};
 prepareLessonDay(fresh);return fresh;
}
function loadState(){try{const activeIdol=localStorage.getItem(ACTIVE_IDOL_KEY);const raw=developerMode?localStorage.getItem(DEV_SAVE_KEY):((activeIdol&&localStorage.getItem(idolSaveKey(activeIdol)))||localStorage.getItem(SAVE_KEY));if(!raw)return null;const s=JSON.parse(raw);if(!s||!s.stats||!Number.isFinite(s.day))return null;if(s.idol==='meru')s.idol='reika';if(s.idol==='setsuna')s.idol='komugi';if(!PLAYABLE_IDOLS.includes(s.idol))s.idol='mirai';s.closet=Array.isArray(s.closet)?s.closet:['uniform'];s.closet=Array.isArray(s.closet)?s.closet.filter(id=>costumes.some(c=>c.id===id)):['uniform'];if(!s.equipped||!s.closet.includes(s.equipped))s.equipped='uniform';s.costumeCoins=Number.isFinite(s.costumeCoins)?Math.max(0,s.costumeCoins):0;s.money=Number.isFinite(s.money)?s.money:500;s.tickets=Number.isFinite(s.tickets)?s.tickets:1;s.fairyName=typeof s.fairyName==='string'&&s.fairyName?s.fairyName:(s.name||'ルミ');s.name=s.fairyName;s.prologueSeen=typeof s.prologueSeen==='boolean'?s.prologueSeen:true;s.productionActive=!!s.productionActive;s.stamina=Number.isFinite(s.stamina)?Math.max(0,Math.min(STAMINA_MAX,s.stamina)):STAMINA_MAX;s.staminaUpdatedAt=Number.isFinite(s.staminaUpdatedAt)?s.staminaUpdatedAt:Date.now();s.trainingStaminaBonus=Math.max(0,Number(s.trainingStaminaBonus)||0);s.trainingStamina=Number.isFinite(s.trainingStamina)?Math.max(0,Math.min(trainingStaminaMax(s),s.trainingStamina)):trainingStaminaMax(s);s.prepPoints=Math.max(0,Number(s.prepPoints)||0);s.ownedSkillCards=Array.isArray(s.ownedSkillCards)?s.ownedSkillCards:[];s.prepItems=Array.isArray(s.prepItems)?s.prepItems:[];s.restUsedDays=Array.isArray(s.restUsedDays)?s.restUsedDays:[];s.lessonLevels=s.lessonLevels||{vocal:1,dance:1,charm:1};const hasWeeklySchedule=Array.isArray(s.weekLessonSchedule)&&s.weekLessonSchedule.length===4;s.weekLessonSchedule=hasWeeklySchedule?s.weekLessonSchedule:null;if(!s.weekLessonSchedule){const focus=idols[s.idol]?.special||'vocal';s.weekLessonSchedule=shuffle([focus,focus,...['vocal','dance','charm'].filter(k=>k!==focus)]);}const lessonDays=[1,3,5,6],lessonIndex=lessonDays.indexOf(Number(s.day)||1);s.lessonSchedule=lessonIndex>=0?[s.weekLessonSchedule[lessonIndex]]:[];s.lessonIndex=hasWeeklySchedule?Math.max(0,Math.min(1,Number(s.lessonIndex)||0)):0;s.lessonPhase=s.lessonIndex>=1?'complete':(lessonIndex>=0?'lesson':'complete');s.actions=lessonIndex>=0&&s.lessonIndex===0?1:0;s.dayActivityDone=hasWeeklySchedule?!!s.dayActivityDone:false;delete s.exLessonLevel;s.runCount=Number.isFinite(s.runCount)?s.runCount:0;s.lifetimeFans=Number.isFinite(s.lifetimeFans)?s.lifetimeFans:s.fans||0;s.skillUses=s.skillUses&&typeof s.skillUses==='object'?s.skillUses:{reika:0};s.skillUses.reika=Math.max(0,Number(s.skillUses.reika)||0);const fairyMeta=getFairyMeta();s.fairyLevel=fairyMeta.level;s.fairyXp=fairyMeta.xp;s.trainingStamina=Math.min(trainingStaminaMax(s),Math.max(0,Number(s.trainingStamina)||trainingStaminaMax(s)));return s;}catch(e){return null;}}

function save(){try{if(state&&state.idol){const fairyMeta=getFairyMeta();state.fairyLevel=fairyMeta.level;state.fairyXp=fairyMeta.xp;if(developerMode){localStorage.setItem(DEV_SAVE_KEY,JSON.stringify(state));}else{localStorage.setItem(SAVE_KEY,JSON.stringify(state));localStorage.setItem(idolSaveKey(state.idol),JSON.stringify(state));localStorage.setItem(ACTIVE_IDOL_KEY,state.idol);}}}catch(e){}}

const prologuePages = {
 mirai:[
  '私が未来と出会ったのは、10年以上前のことだった。\n\n未来（幼少期）「あたしのようせいさん、まだかなぁ？」\n\n私が姿を現すと、未来はぱっと笑顔になった。\n\n未来（幼少期）「わあ！ ようせいさんだあ！」',
  '未来（幼少期）「ねえねえ、おなまえは？」\n\nあなた「私は「＋FAIRY＋」だよ。」\n\n未来（幼少期）「＋FAIRY＋！ これからよろしくね！」\n\nそれから、私は未来のそばで、たくさんの時間を過ごしてきた。',
  '＊　＊　＊\n\nそして今日。アイドル養成学園の入学式を終えた未来は、椅子に座るなり机に突っ伏した。\n\n未来「スピーチ、めっちゃ緊張したー！！」\n\nあなた「でも、ちゃんとできてたよ。」\n\n未来「そうかな？」\n\nあなた「うん。中学でも頑張ってたじゃん！」\n\n未来は照れくさそうに笑った。',
  '未来「でも、これからが本番だよね！ ここには夢を叶えようって頑張ってる人がたくさんいるんだもん。」\n\nあなた「ゆっくり頑張ればいいんだよ。」\n\n未来「うん。でも、誰かの期待を裏切りたくない。頑張るね！」\n\n未来はいつもの明るい笑顔を見せた。それでも、私は少し心配だった。\n\nあなた（心配だな……。）\n\n未来が自分の気持ちを置き去りにしてしまわないように。私はこれからも、そばで見守っていこう。\n\n――星降 未来の、新しい毎日が始まる。'
 ],
 reika:[
  '私が麗華と出会ったのは、10年以上前のことだった。\n\n麗華（幼少期）「物音……だれ？」\n\nあなた「あ、えーっと……」\n\n麗華は不思議そうに私を見つめた。怖がるでもなく、ただ静かに私を見極めようとしているようだった。',
  'あなた「私は妖精だよ。これから麗華のそばにいるんだ。」\n\n麗華（幼少期）「……ふうん。あなたの名前は？」\n\nあなた「＋FAIRY＋だよ。」\n\n麗華（幼少期）「そう。よろしく。」\n\nあまりにもあっさりした返事に、私は少し拍子抜けした。けれど、しばらくして麗華は本から顔を上げた。\n\n麗華（幼少期）「……そこにいてもいいよ。」\n\nそれが麗華なりの歓迎だったのかもしれない。',
  '＊　＊　＊\n\n長い時間が過ぎ、麗華もアイドル養成学園に入学した。\n\n麗華「入学式って案外疲れるね。」\n\nあなた「お疲れさま。緊張した？」\n\n麗華「別に。……ねえ、私は明日から何すればいいの？」\n\nあなた「まだ始まったばかりだし、ゆっくり過ごせばいいよ。友達もいるでしょ？」',
  '麗華「……別にトップアイドルとか目指してないんだけど。」\n\nあなた「うん。麗華がどうしたいかは、麗華が決めればいいんだよ。」\n\n麗華は黙って窓の外を見た。\n\n麗華「……不安だな。」\n\nあなた「そっか。分からないことだらけだもんね。」\n\n麗華「まあ、少しずつ慣れればいいのかな。」\n\n私は麗華の隣に並んだ。夢に向かってまっすぐ走る必要はない。麗華には麗華の歩き方がある。\n\nあなた（明日から楽しみだ！）\n\n――如月 麗華の、新しい毎日が始まる。'
 ],
 komugi:[
  '私がこむぎと出会ったのは、10年以上前のことだった。\n\nあなた「こむぎの夢？」\n\nこむぎ（幼少期）「うん！ うち、アイドルになる！」\n\nこむぎは迷うことなく、目をきらきらさせて答えた。',
  'こむぎ（幼少期）「歌って踊って、みんなを笑顔にするんだ！ うち、絶対アイドルになるからね！」\n\nあなた「素敵な夢だね。応援してるよ。」\n\nこむぎ（幼少期）「約束だよ！」\n\n差し出された小さな指に、私は自分の指を重ねた。\n\nあなた「約束！」',
  '＊　＊　＊\n\nそして今日。入学式を終えたこむぎは、やる気いっぱいに拳を握った。\n\nこむぎ「ふー！ 明日から頑張らなきゃ！」\n\nあなた「頑張りすぎには注意だね。」\n\nこむぎ「えー？ だって、やっとアイドルへの第一歩なんだよ！ 歌もダンスも、もっと上手になりたいもん！」',
  'あなた「うん。でも、ちゃんと休むのも大切だよ。」\n\nこむぎ「よし！ いっぱい頑張って、いっぱい休む！」\n\nこむぎ「ねえ、明日からも一緒だよね？」\n\nあなた「もちろん。私は＋FAIRY＋。ずっとこむぎのそばにいるよ。」\n\nこむぎ「うおおおお！ うちの底力見せてやる！」\n\nあなた「わっ！？ 急に大声出さないでよ！」\n\nこむぎ「あははっ！ ごめんごめん！」\n\nあなた（元気なのはいいこと！）\n\nこむぎの明るさは、これから出会う誰かの背中も押すのだろう。楽しいことばかりではないかもしれない。それでも、私はこむぎの隣で一緒に歩いていく。\n\n――日高 こむぎの、新しい毎日が始まる。'
 ]
};
function showPrologue(returnTo='home'){
 const idol=state.idol||'mirai', char=idols[idol].name, fairyName=state.name||state.fairyName||'ルミ';
 const genericPages=['私が＋IDOL＋と出会った日、＋IDOL＋は自分の夢について話してくれた。','あなた「これからも、そばで応援させてね。」\n\n＋IDOL＋「うん。よろしくね！」','＊　＊　＊\n\n時が過ぎ、＋IDOL＋はアイドル養成学園に入学した。','＋IDOL＋「ここからが本番だね。」\n\nあなた「一緒に、一歩ずつ進んでいこう。」\n\n――＋IDOL＋と妖精の、新しい毎日が始まる。'];
 const sourcePages=prologuePages[idol]||genericPages;
 // Keep the original wording, but show only one sentence at a time.
  const paragraphSeparator=new RegExp("\\n\\n+");const sentencePattern=new RegExp("[^。！？]+(?:。|！|？)(?:」)?|[^。！？]+$","g");const pages=sourcePages.flatMap(page=>page.split(paragraphSeparator).flatMap(paragraph=>paragraph.match(sentencePattern)||[]).map(line=>line.trim()).filter(Boolean));
 let index=0;
 $('setupOverlay').classList.remove('show');
 const screen=$('storyScreen');screen.classList.add('show');screen.setAttribute('aria-hidden','false');
 screen.innerHTML='<header class="fairy-story-top"><div class="fairy-story-brand">✦ Étoile Academy <small>PROLOGUE · はじまりの約束</small></div><button id="prologueSkip" class="fairy-story-skip">スキップ ×</button></header><main class="fairy-story-main"><div class="fairy-story-stars">✧　✦　⋆　✦　✧</div><div class="fairy-story-chapter">PROLOGUE · '+esc(char)+' とあなたの物語</div><div class="fairy-story-art">'+idolPortrait(idol)+'</div><div class="fairy-story-name">'+esc(char)+' ＆ '+esc(state.name||state.fairyName||'ルミ')+'（あなた／妖精）</div><div class="fairy-story-dialogue"><div id="prologueCount"></div><p id="prologueText"></p></div><div class="fairy-story-controls"><button id="prologuePrev" class="secondary">← 前へ</button><button id="prologueNext" class="primary">次へ　→</button></div></main>';
 const finish=()=>{state.prologueSeen=true;save();screen.classList.remove('show');screen.setAttribute('aria-hidden','true');if(state.ending){showFestivalEnding();return;}renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen(returnTo==='story'?'story':'home');toast(returnTo==='story'?'プロローグを読み直したよ。':'アイドルとの約束を胸に、学園生活が始まったよ！');};
 const render=()=>{$('prologueCount').textContent='PAGE '+String(index+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');$('prologueText').textContent=pages[index].replaceAll('＋FAIRY＋',fairyName).replaceAll('＋IDOL＋',char);$('prologuePrev').disabled=index===0;$('prologueNext').textContent=index===pages.length-1?'学園生活へ　✦':'次へ　→';};
 $('prologuePrev')?.addEventListener('click',()=>{if(index>0){index--;render();}});$('prologueNext')?.addEventListener('click',()=>{if(index<pages.length-1){index++;render();}else finish();});$('prologueSkip')?.addEventListener('click',finish);render();
}
function prepareIntro(){
 const eventOverlay=$('eventOverlay');if(eventOverlay){eventOverlay.classList.remove('show');eventOverlay.hidden=true;}
 const prepOverlay=$('productionPrepOverlay');if(prepOverlay)prepOverlay.classList.remove('show');
 const saved=state&&state.stats;
 const storedName=localStorage.getItem(SAVE_KEY+'-fairy-name');
 const nameLabel=document.querySelector('label[for="playerName"]');
 const nameInput=$('playerName');
 const nameNote=nameInput.nextElementSibling;
 const showName=!storedName;
 if(nameLabel)nameLabel.hidden=!showName;
 nameInput.hidden=!showName;
 if(nameNote&&nameNote.classList.contains('tiny-note'))nameNote.hidden=!showName;
 nameInput.value=saved?(state.fairyName||state.name||storedName||'ルミ'):(storedName||'ルミ');
 document.querySelectorAll('.idol-pick').forEach(b=>b.classList.toggle('selected',b.dataset.idol===(saved?state.idol:(localStorage.getItem(ACTIVE_IDOL_KEY)||'mirai'))));renderCostumeChoices();$('beginGame').textContent='物語を始める →';
 $('setupError').textContent='';$('setupOverlay').classList.add('show');
}

function clamp(v,min=0,max=100){return Math.max(min,Math.min(max,Number(v)||0));}
function statName(key){return ({vocal:'ボーカル',dance:'ダンス',charm:'表現'})[key]||key;}
const lessonLabels={vocal:'ボーカル',dance:'ダンス',charm:'表現'};
const lessonIcons={vocal:'🎤',dance:'💃',charm:'✨'};
const supportCardPool=[
 {id:'last-review',name:'振り返りノート',icon:'📖',desc:'直前のレッスン分野を大きく伸ばす（+8）',effect:'previous',gain:8},
 {id:'next-focus',name:'先読みの作戦',icon:'🎯',desc:'次のレッスン分野を強化する（+8）',effect:'next',gain:8},
 {id:'all-round',name:'ひらめきの星',icon:'🌟',desc:'3能力を少しずつ伸ばす（各+2）',effect:'all',gain:2},
 {id:'bond-letter',name:'応援メッセージ',icon:'♡',desc:'絆+3、3能力も各+1',effect:'bond',gain:5},
 {id:'risk-challenge',name:'本番想定の特訓',icon:'⚡',desc:'次のレッスンが60%で+12、40%で+3',effect:'risk',gain:13},
 {id:'sync-support',name:'呼吸を合わせて',icon:'✧',desc:'次のレッスン+5、絆+2',effect:'sync',gain:5},
 {id:'fan-letter',name:'ファンレター',icon:'💌',desc:'能力は伸びないがファン+25',effect:'fans',gain:25}
];
function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function prepareLessonDay(target=state){if(!target)return;const focus=idols[target.idol]?.special||'vocal';if(!Array.isArray(target.weekLessonSchedule)||target.weekLessonSchedule.length!==4)target.weekLessonSchedule=shuffle([focus,focus,...['vocal','dance','charm'].filter(k=>k!==focus)]);const days=[1,3,5,6],idx=days.indexOf(Number(target.day)||1);target.lessonSchedule=idx>=0?[target.weekLessonSchedule[idx]]:[];target.lessonIndex=0;target.lessonPhase=idx>=0?'lesson':'complete';target.supportHand=[];target.actions=idx>=0?1:0;target.doneActions=[];target.dayActivityDone=false;}
function drawSupportHand(){return shuffle(supportCardPool).slice(0,3).map(c=>({...c}));}
function applySupportCard(card){
 if(!card||!state)return;
 const nextKey=state.lessonSchedule?.[state.lessonIndex],previousKey=state.lessonSchedule?.[state.lessonIndex-1];
 let result='';
 if(card.effect==='previous'&&previousKey)state.stats[previousKey]=clamp(state.stats[previousKey]+card.gain);
 else if(card.effect==='next'&&nextKey)state.stats[nextKey]=clamp(state.stats[nextKey]+card.gain);
 else if(card.effect==='risk'&&nextKey){const success=Math.random()<.6,gain=success?12:3;state.stats[nextKey]=clamp(state.stats[nextKey]+gain);result=success?'成功！ 次のレッスン +12':'不発……それでも次のレッスン +3';}
 else if(card.effect==='sync'&&nextKey){state.stats[nextKey]=clamp(state.stats[nextKey]+5);state.stats.bond=clamp(state.stats.bond+2);}
 else if(card.effect==='fans')state.fans+=25;
 else if(card.effect==='bond'){state.stats.bond=clamp(state.stats.bond+3);['vocal','dance','charm'].forEach(k=>state.stats[k]=clamp(state.stats[k]+1));}
 else if(['vocal','dance','charm','bond'].includes(card.effect))state.stats[card.effect]=clamp(state.stats[card.effect]+card.gain);
 else if(card.effect==='all')['vocal','dance','charm'].forEach(k=>state.stats[k]=clamp(state.stats[k]+card.gain));
 else if(card.effect==='allbond')['vocal','dance','charm','bond'].forEach(k=>state.stats[k]=clamp(state.stats[k]+card.gain));
 addLog(card.icon,card.name+'を使ってサポート！ '+(result||card.desc)+'。');
 state.lessonPhase='lesson';state.supportHand=[];
 save();renderPlan();renderHome();sfx('card');
}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
let audioCtx=null;
function sfx(kind='tap'){if(!state?.sfx)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audioCtx=audioCtx||new C();if(audioCtx.state==='suspended')audioCtx.resume();const now=audioCtx.currentTime;const seq=kind==='win'?[660,830,990]:kind==='event'?[440,660]:kind==='live'?[523,659,784]:[kind==='rare'?880:kind==='card'?590:440];seq.forEach((hz,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=kind==='rare'?'triangle':'sine';o.frequency.setValueAtTime(hz,now+i*.1);g.gain.setValueAtTime(.0001,now+i*.1);g.gain.exponentialRampToValueAtTime(.09,now+i*.1+.015);g.gain.exponentialRampToValueAtTime(.0001,now+i*.1+.16);o.connect(g);g.connect(audioCtx.destination);o.start(now+i*.1);o.stop(now+i*.1+.17);});}catch(e){}}
function updateSoundButton(){$('soundToggle').textContent=state?.sfx?'🔊 SE ON':'🔇 SE OFF';$('soundToggle').setAttribute('aria-pressed',String(!!state?.sfx));}
function syncProductionNavigation(){
 const active=!!state?.productionActive;
 document.querySelectorAll('[data-production-nav]').forEach(el=>{
  el.hidden=!active;
  el.setAttribute('aria-hidden',String(!active));
  el.disabled=!active;
 });
 document.querySelectorAll('[data-area-explore-nav]').forEach(el=>{
  el.hidden=active;
  el.setAttribute('aria-hidden',String(active));
  el.disabled=active;
 });
 document.querySelectorAll('[data-nonproduction-nav]').forEach(el=>{
  el.hidden=active;
  el.setAttribute('aria-hidden',String(active));
  el.disabled=active;
 });
}
function showScreen(screen){
 if(state?.productionActive&&!developerMode&&!['plan','live'].includes(screen)){toast('育成中はメニューから終了してね。');return;}
 if(screen==='live'&&state?.productionActive&&!developerMode&&!state.ending&&state.actions>0){toast('今日のスケジュールをすべて終えると、オーディションに参加できるよ。');return;}
 const allowedScreens=['home','plan','gacha','upgrade','story','live','closet'];
 if(!allowedScreens.includes(screen))return;
 const productionScreens=['plan','upgrade','live'];
 if(productionScreens.includes(screen) && !(typeof state !== 'undefined' && state && state.productionActive)){syncProductionNavigation();showScreen('home');return;}
 const screens=document.querySelectorAll('#gameMain .screen');
 screens.forEach(el=>{
  const active=el.id==='screen-'+screen;
  el.classList.toggle('active',active);
  el.style.display=active?'block':'none';
  el.setAttribute('aria-hidden',String(!active));
 });
 document.querySelectorAll('[data-screen]').forEach(el=>{
  const active=el.dataset.screen===screen;
  el.classList.toggle('active',active);
  if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
 });
 syncProductionNavigation();
 if(screen==='home')renderHome();
 else if(screen==='plan')renderPlan();
 else if(screen==='gacha')renderGacha();
 else if(screen==='upgrade')renderUpgrade();
 else if(screen==='story')renderStory();
 else if(screen==='live')renderLive();
 else if(screen==='closet')renderCloset();
 window.scrollTo({top:0,behavior:'smooth'});
}
function statusCard(key,icon){const v=state.stats[key];return '<div class="stat-card"><div class="stat-top">'+statName(key)+'<span class="stat-icon">'+icon+'</span></div><div class="stat-number">'+v+'<small> / 100</small></div><div class="meter"><span style="width:'+v+'%"></span></div></div>';}
function nextStoryText(){const s=state.storyIndex;const char=idols[state.idol].name;const lines=[
 {label:'EPISODE 01 · THE FIRST STEP',title:'「センターに立ちたい」',body:'入学して初めての朝。掲示板に貼られた最終オーディションのポスターを見て、あなたは思わず足を止めた。\n\n7日後、学園でいちばん大きなステージが開かれる。けれど、同じ夢を追うライバル・凛音は、すでに完成されたスターだった。\n\n'+char+'「ねえ。簡単じゃないのはわかってる。でも……本気で目指してみない？」',choices:[['「絶対にセンターを取ろう！」','bold'],['「まずは自分たちらしいステージを作ろう」','kind'],['「仲間を集めて作戦会議しよう」','team']]},
 {label:'EPISODE 02 · A RIVAL',title:'「勝ちたい理由」',body:'練習室の鏡越しに、凛音と目が合った。\n\n凛音「勝つって言うだけなら簡単。あなたは、何を見せてくれるの？」\n\n言い返したい。でも、彼女の言葉が胸に残る。',choices:[['正面から勝負を宣言する','bold'],['相手の実力を認め、学べるところを探す','kind'],['自分たちの強みを仲間と話し合う','team']]},
 {label:'EPISODE 03 · THE CRACK',title:'「うまくいかない日」',body:'何度合わせても、振り付けがそろわない。焦りから言葉が強くなって、練習室に沈黙が落ちた。\n\n'+char+'「……このままじゃ、みんなバラバラになっちゃう」\n\nあなたは、どうする？',choices:[['いったん休憩して、全員の話を聞く','kind'],['目標を決め直して、もう一度合わせる','bold'],['それぞれの得意分野を活かす構成に変える','team']]},
 {label:'EPISODE 04 · THE SECRET',title:'「ライバルの涙」',body:'夜の練習室。ひとりで残っていた凛音が、初めて弱音をこぼした。\n\n凛音「期待されるほど、失敗できなくなる。あなたたちがまぶしく見える日もあるんだ」\n\nライバルは、ただの敵じゃないのかもしれない。',choices:[['「私も怖いよ」と本音を話す','kind'],['「それでもステージでは全力で勝負しよう」','bold'],['一緒に練習しようと誘う','team']]},
 {label:'EPISODE 05 · THE CHOICE',title:'「最後の作戦会議」',body:'オーディションまであと少し。歌を磨くか、ダンスをそろえるか、それとも表現で勝負するか。全部を完璧にする時間はない。\n\n'+char+'「何を選んでも、私たちのステージ。最後まで信じてる」',choices:[['歌を主役にする','vocal'],['ダンスを主役にする','dance'],['表現と絆を主役にする','charm']]}
];return lines[Math.min(s,lines.length-1)];}
const MISSION_KEY='etoile-academy-missions-v1';
function missionDate(d=new Date()){return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function missionData(){let x;try{x=JSON.parse(localStorage.getItem(developerMode?DEV_MISSION_KEY:MISSION_KEY)||'{}')}catch(e){x={}}if(!x||typeof x!=='object')x={};const today=missionDate();if(x.day!==today){x.day=today;x.daily={activity:0,actions:0,live:0,story:0};x.claimed=[];x.loginClaimed=false;}const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));const week=missionDate(d);if(x.week!==week){x.week=week;x.weekly={actions:0,live:0,story:0};x.weekClaims=[];}x.daily=x.daily||{actions:0,live:0,story:0};x.weekly=x.weekly||{actions:0,live:0,story:0};x.claimed=x.claimed||[];x.weekClaims=x.weekClaims||[];if(x.lastLogin!==today){const y=new Date();y.setDate(y.getDate()-1);x.streak=x.lastLogin===missionDate(y)?(x.streak||0)+1:1;x.lastLogin=today;x.loginClaimed=false;}try{localStorage.setItem(developerMode?DEV_MISSION_KEY:MISSION_KEY,JSON.stringify(x))}catch(e){}return x;}
function missionSave(x){try{localStorage.setItem(developerMode?DEV_MISSION_KEY:MISSION_KEY,JSON.stringify(x))}catch(e){}}
function missionRewards(r){state.jewels=(state.jewels||0)+(r.jewels||0);state.money=(state.money||0)+(r.money||0);state.fans=(state.fans||0)+(r.fans||0);state.tickets=(state.tickets||0)+(r.tickets||0);save();}
function renderMissions(){const d=missionData();const defs=[{id:'activity',label:'今日の活動を1回完了',goal:1,reward:{jewels:20,money:50},daily:true},{id:'actions',label:'レッスンを合計4回',goal:4,reward:{jewels:80,money:250}},{id:'live',label:'最終オーディションに挑戦',goal:1,reward:{jewels:50,fans:25}},{id:'story',label:'ストーリーを1回選択',goal:1,reward:{money:80,jewels:10}}];function row(m){const p=m.daily?d.daily:d.weekly;const claims=m.daily?d.claimed:d.weekClaims;const n=Math.min(m.goal,p[m.id]||0);const key=(m.daily?'d:':'w:')+m.id;const claimed=claims.includes(key);const rewards=Object.entries(m.reward).map(([k,v])=>(({jewels:'💎',money:'💰',fans:'♡',tickets:'🎟️'}[k])+'+'+v)).join(' ');return '<div class="mission-row"><div class="mission-info"><strong>'+m.label+'</strong><small>'+n+'/'+m.goal+' · '+rewards+'</small><div class="mission-meter"><span style="width:'+(n/m.goal*100)+'%"></span></div></div><button class="mission-claim" data-claim-mission="'+key+'" '+(claimed||n<m.goal?'disabled':'')+'>'+(claimed?'受取済':n>=m.goal?'受け取る':'未達成')+'</button></div>'; }const login=50+Math.min(6,(d.streak||1)-1)*10;$('missionPanel').innerHTML='<div class="section-title"><h3>ミッション＆ログインボーナス</h3><small>報酬を受け取ろう</small></div><div class="mission-columns"><section class="card"><div class="card-head"><h3>☀ ログインボーナス</h3><span class="tag">連続 '+d.streak+' 日</span></div><p class="mission-login-note">今日の報酬：💎 '+login+'</p><button class="primary" data-claim-login '+(d.loginClaimed?'disabled':'')+'>'+(d.loginClaimed?'受取済':'受け取る')+'</button></section><section class="card"><div class="card-head"><h3>✦ デイリーミッション</h3><span class="tag">毎日更新</span></div>'+defs.filter(m=>m.daily).map(row).join('')+'</section><section class="card"><div class="card-head"><h3>🏆 ウィークリーミッション</h3><span class="tag">月曜更新</span></div>'+defs.filter(m=>!m.daily).map(row).join('')+'</section></div>';}
function missionProgress(type){const d=missionData();d.daily[type]=(d.daily[type]||0)+1;d.weekly[type]=(d.weekly[type]||0)+1;missionSave(d);}
function claimMission(key){const d=missionData();const daily=key.startsWith('d:');const id=key.slice(2);const m=(daily?[{id:'activity',goal:1,reward:{jewels:20,money:50}}]:[{id:'actions',goal:4,reward:{jewels:80,money:250}},{id:'live',goal:1,reward:{jewels:50,fans:25}},{id:'story',goal:1,reward:{money:80,jewels:10}}]).find(x=>x.id===id);const p=daily?d.daily:d.weekly,claims=daily?d.claimed:d.weekClaims;if(!m||claims.includes(key)||((p[id]||0)<m.goal)){toast('まだ達成していないよ。');return;}claims.push(key);missionRewards(m.reward);missionSave(d);renderHome();toast('ミッション報酬を受け取ったよ！');}
function claimLogin(){const d=missionData();if(d.loginClaimed){toast('今日は受取済みだよ。');return;}d.loginClaimed=true;missionRewards({jewels:50+Math.min(6,(d.streak||1)-1)*10});missionSave(d);renderHome();toast('ログインボーナスを受け取ったよ！');}
function renderHome(){recoverStamina();
 const homeIdol=localStorage.getItem(developerMode?DEV_HOME_IDOL_KEY:HOME_IDOL_KEY)||state.idol||'mirai';
 const idol=idols[homeIdol]||idols.mirai;
 const lines={
  mirai:['よろしくね！','私にできることなら、なんでも頑張るよ！','期待してくれてるなら、それに応えたいな。'],
  reika:['私も、もっと頑張らないといけませんね。','まだ自信はありません。でも、挑戦してみたいんです。','自分に何ができるのか、確かめてみたいです。'],
  komugi:['ねえねえ！一緒に練習しよーっ！','こむぎ、ずーっとアイドルになりたかったんだ！','次は絶対できるもん！'],
  meru:['みんなに、めるの可愛いところをいっぱい見てほしいな♡','はぁ！？ なんでめるがそんなことしなきゃいけないわけ！'],
  tsukiyo:['私にできることがあれば、いつでも言ってくださいね。','誰かの力になれるのって、素敵なことだと思うんです。','ふふ、大丈夫ですよ。逃げられないようにしておきますからね。'],
  arashi:['はーっはっはっは！私の勝ちだ！貴様のパフォーマンスも素晴らしかったがな！','お前、なかなかやるじゃないか！','さあ、次はどいつが私の相手をしてくれる！'],
  setsuna:['……あ、えっと。よろしくお願いします。','私、人と話すの……あんまり得意じゃなくて。','……もう少しだけ、ここにいてもいいですか？'],
  shinoha:['……あれ、もう始まってた？','頑張るのって、難しいね。私にはちょっと、向いてないかも。','でも……できないままなのは、少し悔しい。','ねえ。私がステージに立つのって、そんなに不思議？','……ふふ。今日はちょっとだけ、調子がいいみたい。'],
  ramu:['ごきげんよう！ 本日もよろしくお願いいたしますわ！','わたくし、もっと素敵なアイドルになりたいんです！','あらあら、そんなに簡単に信じてしまってよろしいのですか？','ふふっ、もちろん計算のうちですわ。','アイドルというものは、夢を売るお仕事でしょう？ でしたら、わたくし自身も商品価値を高めなくては。'],
  shion:['えっ！？ うわ忘れ物したかも！','私アイドルだからトイレ行かないよ！','〇〇と頑張れて楽しかったよ。','行け行け！ 勝てる勝てる！','あー、そういうのはちょっと受け付けてないんで。はい。'],
  arisu:['あははっ、そんな緊張せんでもええよ！','困ったときはお姉さんに任せとき！','ええやんええやん！ めっちゃええ感じやで！','頑張ってるん、ちゃんと見とるからな。','無理して笑わんでもええんよ。うちはいつでも味方やから。'],
  yuri:['あらあら、どうしたの？ そんなに慌てちゃって。','ふふ、ゆっくりでいいのよ。急がなくても大丈夫。','頑張ったわね。よしよし、えらいえらい。','そんな顔されたら、もっと甘やかしたくなっちゃうわ。','ステージの上では、私のことをいっぱい見ていてね？'],
  haruka:['その程度で満足するつもり？ まだ先があるでしょう。','努力した時間は裏切らない。けれど、努力しただけで勝てるほど甘くもないわ。','私を目標にするのは構わない。でも、追いつくつもりなら覚悟して。','未来なら大丈夫。あの子は、私が思っているよりずっと強いから。','……期待しているわ。あなたにも、未来にも。','あの子の期待を裏切るわけにはいかない。それだけは、絶対に。']
 }; const quotes=lines[homeIdol]||[idol.voice||'今日もよろしくね。'];
 const quote=quotes[(state.homeLineIndex||0)%quotes.length];
 const picker=Object.entries(idols).map(([id,x])=>'<button class="home-idol-choice '+(id===homeIdol?'selected':'')+'" data-home-idol="'+id+'">'+x.emoji+' '+x.name+'</button>').join('');
 $('dayBadge').textContent='MY PAGE';
 $('screen-home').innerHTML='<div class="mypage-top"><span class="eyebrow">ÉTOILE ACADEMY · MY PAGE</span><span class="mypage-day">日常のひととき · 妖精 Lv.'+getFairyMeta().level+'</span></div><section class="mypage-stage idol-'+homeIdol+'"><div class="mypage-glow"></div><div class="mypage-copy"><span class="eyebrow">WELCOME BACK</span><h1>'+esc(idol.name)+'</h1><p>'+esc(idol.role)+'</p><div class="idol-dialogue"><span class="dialogue-label">VOICE</span><p id="homeIdolLine">'+esc(quote)+'</p><button class="dialogue-next" data-home-line>別のセリフを聞く ↻</button></div></div><div class="mypage-portrait" aria-label="'+esc(idol.name)+'">'+idolPortrait(homeIdol)+'</div><div class="mypage-caption">TODAY WITH　✦　'+esc(idol.name)+'</div></section><section class="home-idol-setting"><span class="eyebrow">HOME IDOL</span><strong>ホームに遊びに来てくれるアイドル</strong><div class="home-idol-choices">'+picker+'</div></section><section class="home-production-entry"><div><span class="eyebrow">FAIRY SUPPORT</span><h2>妖精としてアイドルをサポート</h2><p>アイドルと一緒に、レッスンとステージに向き合おう。</p></div><div class="stamina-home">スタミナ <strong>'+state.stamina+' / '+STAMINA_MAX+'</strong><small>'+staminaLabel()+'（30分で1回復）</small><br>体力 <strong>'+state.trainingStamina+' / '+trainingStaminaMax()+'</strong><small>育成中の行動・カード使用で消費</small></div><button class="primary" data-start-production '+(state.stamina<1?'disabled':'')+'>サポートを始める　→</button></section><div class="mypage-shortcuts"><button class="mypage-link" data-go="gacha"><span>✧</span><b>ガチャ</b><small>衣装との出会い</small></button><button class="mypage-link" data-go="closet"><span>♔</span><b>衣装ルーム</b><small>衣装スキル強化</small></button><button class="mypage-link" data-go="story"><span>▤</span><b>ストーリー</b><small>物語を読む</small></button></div>';
}
function lessonDecision(key){
 const current=Number(state.stats[key])||0,room=Math.max(0,100-current),bond=Number(state.stats.bond)||0;
 const bondGain=bond<50?2:bond<80?1:0;
 const potential=room>=20?'大きい':room>=8?'まだある':room>0?'少ない':'上限';
 const bondStatus=bond<35?'絆を育てる余地が大きい':bond<65?'絆もまだ伸ばせる':bond<85?'絆は十分育っている':'絆はかなり深まっている';
 const stats=[['vocal',state.stats.vocal],['dance',state.stats.dance],['charm',state.stats.charm]].sort((a,b)=>b[1]-a[1]);
 const labels={vocal:'ボーカル',dance:'ダンス',charm:'表現力'};
 return {current,room,bond,bondGain,potential,bondStatus,scoreFocusLabel:labels[stats[0][0]],scoreWeakLabel:labels[stats[2][0]]};
}
function festivalRivalBase(){return FESTIVAL_RIVAL_TARGET;}
function festivalRivalRange(){return {min:FESTIVAL_RIVAL_TARGET,max:FESTIVAL_RIVAL_TARGET};}
function projectedFestivalLiveScore(){
 const avgPower=(state.stats.vocal+state.stats.dance+state.stats.charm)/3,costume=costumes.find(x=>x.id===state.equipped);
 return Math.round((10.5+avgPower*.42+Math.floor(state.stats.bond*.12)+(costume?.bonus||0))*3+6.5+(getFairyMeta().level-1)*3);
}

function renderStoryDay(){const story=nextStoryText(),done=!!state.dayActivityDone,choices=done?'<div class="notice">今日は活動終了。</div>':story.choices.map((c,i)=>'<button class="choice-btn" data-story-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('');$('screen-plan').innerHTML='<div class="section-head"><div class="eyebrow">DAY 02 · STORY</div><h2>パラメータアップストーリー</h2><p>'+esc(story.body)+'</p></div><div class="choice-stack">'+choices+'</div>'+restButtonHtml()+'<button class="primary wide" data-next-day '+(!done?'disabled':'')+'>3日目へ →</button>';}
function renderBusinessDay(){const done=!!state.dayActivityDone;$('screen-plan').innerHTML='<div class="section-head"><div class="eyebrow">DAY 04 · BUSINESS</div><h2>営業活動</h2><p>ミニライブでファンを増やすか、配信で少し体力を回復するか選ぼう。</p></div><div class="choice-stack">'+(done?'<div class="notice">今日の営業は完了。</div>':'<button class="primary" data-business-choice="mini">ミニライブに出演する<small>ファン +20 · 準備ポイント +3</small></button><button class="secondary" data-business-choice="stream">配信をする<small>体力 +'+STREAM_STAMINA_RECOVERY+' · ファン +5 · 準備ポイント +3</small></button>')+'</div>'+restButtonHtml()+'<button class="primary wide" data-next-day '+(!done?'disabled':'')+'>5日目へ →</button>';}
function restButtonHtml(){const used=(state.restUsedDays||[]).includes(state.day),done=!!state.dayActivityDone;return '<div class="card"><h3>休息</h3><p>休息すると今日はほかの活動を選べない。体力を '+REST_STAMINA_RECOVERY+' 回復（1日1回）。</p><button class="secondary wide" data-rest-day '+(used||done||state.trainingStamina>=trainingStaminaMax()?'disabled':'')+'>'+(used||done?'今日は活動終了':state.trainingStamina>=trainingStaminaMax()?'体力は満タン':'休息する　+'+REST_STAMINA_RECOVERY)+'</button></div>';}
function restToday(){if(state.dayActivityDone||(state.restUsedDays||[]).includes(state.day))return;const n=recoverTrainingStamina(REST_STAMINA_RECOVERY);if(n<=0)return;state.restUsedDays.push(state.day);state.dayActivityDone=true;state.lessonPhase='complete';state.actions=0;state.lessonIndex=Math.max(1,Number(state.lessonIndex)||0);save();renderPlan();renderHome();toast('休息したよ。今日はこれで活動終了！ 体力 +'+n);setTimeout(()=>offerDayEnd(),350);}
function chooseBusiness(kind){if(state.day!==4||state.dayActivityDone)return;if(kind==='stream'){const n=recoverTrainingStamina(STREAM_STAMINA_RECOVERY);state.fans+=5;addLog('📱','配信で体力 +'+n+'、ファン +5。');}else{state.fans+=20;state.stats.bond=clamp(state.stats.bond+2);addLog('🎤','ミニライブでファン +20、絆 +2。');}state.prepPoints=(state.prepPoints||0)+3;state.dayActivityDone=true;missionProgress('activity');save();renderPlan();renderHome();toast('営業完了！ 準備ポイント +3。');}
const prepSkillDefinitions=[{id:'voice-note',name:'ボーカル強化カード',type:'vocal',base:18,icon:'🎤',desc:'ボーカルのスキルカード。18pt。'},{id:'dance-step',name:'ステップアップカード',type:'dance',base:18,icon:'💃',desc:'ダンスのスキルカード。18pt。'},{id:'charm-light',name:'スポットライトカード',type:'charm',base:18,icon:'✨',desc:'表現のスキルカード。18pt。'}];
function renderExamPreparation(){const owned=state.ownedSkillCards||[],cards=prepSkillDefinitions.map(c=>'<div class="card"><strong>'+c.name+'</strong><p>'+c.desc+'</p><button class="secondary" data-prep-skill="'+c.id+'" '+(owned.includes(c.id)||state.prepPoints<5?'disabled':'')+'>'+(owned.includes(c.id)?'獲得済み':'獲得する · 5pt')+'</button></div>').join('');$('screen-plan').innerHTML='<div class="section-head"><div class="eyebrow">DAY 07 · EXAM PREPARATION</div><h2>最終オーディションの準備</h2><p>1週間で貯めたポイントを使って、最後のステージに備えよう。</p></div><div class="produce-wallet"><strong>準備ポイント '+(state.prepPoints||0)+'pt</strong>　·　体力 '+state.trainingStamina+' / '+trainingStaminaMax()+'</div><div class="card"><h3>体力回復</h3><p>4ptで体力を20回復。</p><button class="secondary" data-prep-recover '+(state.prepPoints<4||state.trainingStamina>=trainingStaminaMax()?'disabled':'')+'>体力を回復する · 4pt</button></div><div class="card"><h3>アイテム</h3><p>3ptで好きな能力を +4。</p><div class="action-grid"><button class="secondary" data-prep-stat="vocal" '+(state.prepPoints<3?'disabled':'')+'>ボーカル +4 · 3pt</button><button class="secondary" data-prep-stat="dance" '+(state.prepPoints<3?'disabled':'')+'>ダンス +4 · 3pt</button><button class="secondary" data-prep-stat="charm" '+(state.prepPoints<3?'disabled':'')+'>表現 +4 · 3pt</button></div></div><h3>未獲得スキルカード</h3><div class="action-grid">'+cards+'</div>'+restButtonHtml()+'<button class="primary wide" data-start-festival>最終オーディションを開始する →</button>';}
function buyPrepRecovery(){if(state.prepPoints<4||state.trainingStamina>=trainingStaminaMax())return;state.prepPoints-=4;const n=recoverTrainingStamina(20);save();renderPlan();toast('体力を '+n+' 回復したよ。');}
function buyPrepStat(k){if(!['vocal','dance','charm'].includes(k)||state.prepPoints<3)return;state.prepPoints-=3;state.stats[k]=clamp(state.stats[k]+4);state.prepItems.push(k);save();renderPlan();toast(statName(k)+' +4！');}
function buyPrepSkill(id){const c=prepSkillDefinitions.find(x=>x.id===id);if(!c||state.prepPoints<5||state.ownedSkillCards.includes(id))return;state.prepPoints-=5;state.ownedSkillCards.push(id);save();renderPlan();toast(c.name+'を獲得！');}
function renderPlan(){
 if(!state.productionActive){$('screen-plan').innerHTML='<div class="empty-state">アイドルの活動を始めると、ここでレッスンが始まるよ。</div>';return;}
 if(state.day===2){renderStoryDay();return;}
 if(state.day===4){renderBusinessDay();return;}
 if(state.day===7){renderExamPreparation();return;}
 const schedule=state.lessonSchedule||[];
 const current=state.dayActivityDone?null:(schedule[state.lessonIndex]||null);
 const progress=current?'<span class="lesson-step current">'+lessonIcons[current]+' '+lessonLabels[current]+'</span>':'<span class="lesson-step done">✓ 完了</span>';
 let activity='';
 if(current){
  const d=lessonDecision(current);
  const factors='<div class="lesson-factors"><div class="factor-card"><small>伸びしろ · '+statName(current)+'</small><strong>'+d.current+' / 100</strong><span>残り '+d.room+' · '+d.potential+'</span></div><div class="factor-card"><small>絆 · '+d.bond+' / 100</small><strong>'+d.bondStatus+'</strong><span>「気持ちを支える」で絆 +'+d.bondGain+'</span></div><div class="factor-card"><small>ステージで活きる力</small><strong>'+d.scoreFocusLabel+'</strong><span>現在の最高能力。低い分野は '+d.scoreWeakLabel+'</span></div></div>';
  activity='<div class="lesson-current"><div class="eyebrow">IDOL-SELECTED LESSON · DAY '+state.day+'</div><div class="lesson-current-icon">'+lessonIcons[current]+'</div><h3>'+lessonLabels[current]+'レッスン</h3><p>'+esc(idols[state.idol].name)+'が決めた今日のレッスン。妖精は支え方を選ぼう。</p>'+factors+'<div class="lesson-approach-grid"><button class="secondary" data-lesson-approach="steady"><strong>安定を優先</strong><small>確実に能力を伸ばす</small></button><button class="primary" data-lesson-approach="challenge"><strong>限界に挑戦</strong><small>成功すれば大きく成長。失敗しても前進</small></button><button class="secondary" data-lesson-approach="bond"><strong>気持ちを支える</strong><small>能力と絆を一緒に育てる</small></button></div></div>';
 }else{
  activity='<div class="lesson-current"><h3>今日のレッスンはすべて終了！</h3><p>次の日の活動に備えよう。</p></div>';
 }
 $('screen-plan').innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">WEEKLY ACTIVITY · DAY '+state.day+' / 7</div><h2>'+esc(idols[state.idol].name)+'の今日のレッスン</h2><p>1日につきレッスンは1回。今日の分野だけを成長させよう。</p></div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div><div class="produce-status"><div class="stats-grid">'+statusCard('vocal','♫')+statusCard('dance','♧')+statusCard('charm','✧')+statusCard('bond','♡')+'</div><div class="produce-wallet">体力 '+state.trainingStamina+' / '+trainingStaminaMax()+'　·　準備ポイント '+(state.prepPoints||0)+'<br>💎 '+state.jewels+'　♡ '+state.fans+'　💰 '+(state.money||0)+'</div></div><div class="lesson-schedule"><div class="section-title"><h3>今日のレッスン</h3><small>1日1回 · 残り '+state.actions+'</small></div><div class="lesson-steps">'+progress+'</div></div>'+activity+'<div class="card"><div class="card-head"><h3>今日のログ</h3><span class="tag">'+state.logs.length+'件</span></div><div class="log-list">'+(state.logs.slice(-4).reverse().map(l=>'<div class="log-item"><span>'+l.icon+'</span><div>'+esc(l.text)+'</div></div>').join('')||'<div class="empty-state">今日の活動はまだ始まっていないよ。</div>')+'</div></div>'+restButtonHtml()+(current?'':'<button class="primary wide" data-next-day>次の日へ →</button>');
}
function renderStory(){
 const s=nextStoryText();const already=state.storySeen.includes(state.storyIndex);
 const episodeTitles=['「センターに立ちたい」','「勝ちたい理由」','「うまくいかない日」','「ライバルの涙」','「最後の作戦会議」'];
 $('screen-story').innerHTML='<div class="section-head"><div class="eyebrow">STORY MODE · '+s.label+'</div><h2>最終オーディションまでの7日間</h2><p>読み終えたエピソードも、いつでも選んで読み直せるよ。</p></div><div class="episode-archive"><button class="secondary wide" data-read-prologue>✦ プロローグを読み直す</button><div class="eyebrow">EPISODE ARCHIVE · 読み直す</div><div class="choice-stack episode-archive-list">'+episodeTitles.map((title,i)=>'<button class="choice-btn" data-read-story="'+i+'">'+(state.storySeen.includes(i)?'✓ ':'')+'EP '+String(i+1).padStart(2,'0')+'　'+title+(i===state.storyIndex?'　◀':'')+'</button>').join('')+'</div></div><div class="story-layout"><div class="story-stage"><div class="scene-label">'+s.label+'</div><h2>'+s.title+'</h2><p>'+esc(s.body)+'</p>'+(already?'<div class="notice">読了済みエピソード（選択結果は保存されています）。何度でも読み直せるよ。</div>':'<div class="choice-stack">'+s.choices.map((c,i)=>'<button class="choice-btn" data-story-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('')+'</div>')+(state.storyIndex<4?'<button class="secondary wide" data-next-story>次のエピソードへ →</button>':'<div class="notice">オーディション本番が近い。最後の準備をしよう。</div>')+'</div><aside class="story-side"><div class="cast-big">'+idolPortrait(state.idol)+'</div><strong>'+esc(idols[state.idol].name)+'</strong><p>'+esc(idols[state.idol].role)+'</p><div class="eyebrow">YOUR CHOICES</div><div class="log-list">'+(state.storySeen.length?state.storySeen.map(i=>'<div class="log-item"><span>✦</span><div>エピソード '+(i+1)+' をクリア</div></div>').join(''):'<div class="empty-state">まだ選択していないよ。</div>')+'</div></aside></div>';
}
function renderLive(){
 if(!state.productionActive){$('screen-live').innerHTML='<div class="empty-state">活動開始後にオーディションへ挑戦できるよ。</div>';return;}
 const live=$('screen-live');
 if(!battle&&!state.ending&&state.day<7){live.innerHTML='<div class="empty-state">最終オーディションは7日目に行われるよ。</div>';return;}
 if(battle&&!battle.finished){
  const turnLabel=LIVE_TURN_LABELS[battle.turnType]||'ライブ';
  const effect=battle.effect?'<div class="battle-skill-effect"><span>'+battle.effect.icon+'</span><div><strong>'+battle.effect.title+'</strong><small>'+battle.effect.detail+'</small></div></div>':'';
  live.innerHTML='<div class="production-heading"><div class="section-head"><div class="eyebrow">'+(battle.mode==='festival'?'FINAL AUDITION':'AUDITION BATTLE')+' · TURN '+(battle.turn+1)+' / '+battle.turnCount+'</div><h2>'+turnLabel+'ターン</h2><p>手札は全分野からランダム。ターンの分野に関係なく、好きなカードを選べるよ。'+(battle.maxPlaysThisTurn>1?'このターンは2枚使える！':'')+'</p></div><div class="live-stage"><div class="eyebrow">LIVE BATTLE · VS RINNE</div><h2>スポットライトは、誰のもの？</h2><p>'+battle.turnCount+'ターンの合計スコアで勝負。ライバルのスコアは固定。</p><div class="live-metrics"><div class="live-metric"><small>体力</small><strong>'+state.trainingStamina+' / '+trainingStaminaMax()+'</strong></div><div class="live-metric"><small>あなた</small><strong>'+battle.player+'</strong></div><div class="live-metric"><small>凛音</small><strong>'+battle.rival+'</strong></div><div class="live-metric"><small>コンボ</small><strong>'+battle.combo+'x</strong></div></div>'+effect+'<div class="performance-options">'+battle.hand.map((c,i)=>'<button class="performance-card '+(battle.selectedCardIndex===i?'card-selected':'')+'" data-play-card="'+i+'" '+(battle.cardSelectionPending?'disabled':'')+' aria-pressed="'+(battle.selectedCardIndex===i?'true':'false')+'"><span class="picon">'+c.icon+'</span><strong>'+c.name+'</strong><small>'+LIVE_CARD_LABELS[c.type]+' · 基礎 '+c.base+'pt<br>'+c.desc+'</small></button>').join('')+'</div><div class="live-log" id="battleLog">'+esc(battle.log||'手札から1枚選ぼう。')+'</div>'+(state.trainingStamina<LIVE_CARD_STAMINA_COST&&!battle.waiting?'<button class="secondary wide" data-skip-turn>体力不足：ターンをスキップして体力 +'+TURN_SKIP_STAMINA_RECOVERY+'</button>':'')+(battle.waiting?'<button class="primary wide" data-next-turn>'+(battle.turn>=battle.turnCount-1?'結果を見る →':'次のターンへ →')+'</button>':'')+'</div><button class="secondary production-menu-button" data-open-production-menu>メニュー ☰</button></div>';
  return;
 }
 if(battle&&battle.finished){
  const nextAction=battle.mode==='festival'?'<button class="primary wide" data-festival-ending>オーディション結果を見る →</button>':(state.day>=7?'<button class="primary wide" data-start-festival>最終オーディションへ →</button>':'<button class="secondary wide" data-next-day>休んで次の日へ →</button>');
  live.innerHTML='<div class="section-head"><div class="eyebrow">AUDITION RESULT</div><h2>ステージの結果</h2></div><div class="ending-card"><div class="end-icon">'+(battle.won?'🏆':'✨')+'</div><h2>'+(battle.won?'勝利！あなたたちのステージ！':'惜敗。でも、ここから強くなる。')+'</h2><p>最終スコア '+(battle.mode==='festival'?battle.finalScore:battle.player)+' 対 '+battle.rival+'<br>ファン +'+battle.rewardFans+' · ジュエル +'+battle.rewardJewels+(battle.won?' · 絆 +3':' · 絆 +1')+'</p>'+(state.actions<=0&&!state.ending?nextAction:'')+'</div>';
  return;
 }
 live.innerHTML='<div class="section-head"><div class="eyebrow">AUDITION BATTLE · LIVE PERFORMANCE</div><h2>'+(state.ending?'オーディション結果':'オーディションに挑戦')+'</h2><p>能力と選択がスコアに反映される、ターン制の戦略バトル。勝てばファンとジュエルを獲得できる。</p></div><div class="live-stage"><div class="eyebrow">LIVE BATTLE · VS RINNE</div><h2>'+(state.day>=7?'最終オーディション':'校内オーディション')+'</h2><p>'+(state.day>=7?'7日間の努力を、最後のステージにぶつけよう。':'本番に向けて今の実力を試そう。')+' ライブ参加は1日1回。参加費は'+(state.day>=7?'無料（最終オーディション）':'💎10')+'。</p><div class="live-metrics"><div class="live-metric"><small>歌唱力</small><strong>'+state.stats.vocal+'</strong></div><div class="live-metric"><small>ダンス</small><strong>'+state.stats.dance+'</strong></div><div class="live-metric"><small>表現力</small><strong>'+state.stats.charm+'</strong></div></div><div class="live-log">相棒：'+esc(idols[state.idol].name)+' · 衣装：'+esc(costumes.find(c=>c.id===state.equipped)?.name||'はじまりの制服')+'<br>ターン分野はランダム。手札は毎回、全分野から3枚。</div><button class="primary wide" data-start-festival '+(state.day!==7||state.festivalBattleStarted?'disabled':'')+'>最終オーディションに参加する →</button>'+'</div>';
}
function renderUpgrade(){if(!state.productionActive){$('screen-upgrade').innerHTML='<div class="empty-state">活動開始後に利用できるよ。</div>';return;}
 const levels=state.lessonLevels||{vocal:1,dance:1,charm:1};
 const labels={vocal:'ボーカルレッスン',dance:'ダンスレッスン',charm:'表現レッスン'};
 const icons={vocal:'🎤',dance:'💃',charm:'✨'};
 const normalCards=['vocal','dance','charm'].map(k=>{const lv=levels[k]||1,cost=100*lv;return '<div class="card"><div class="card-head"><h3>'+icons[k]+' '+labels[k]+'</h3><span class="tag">Lv.'+lv+'</span></div><p class="subcopy">'+({vocal:'歌唱力の成長効率を上げる。',dance:'ダンスの成長効率を上げる。',charm:'表現力の成長効率を上げる。'}[k])+'</p><button class="secondary" data-open-upgrade="'+k+'">強化する</button><div class="upgrade-controls" data-upgrade-panel="'+k+'" hidden><p>Lv.'+lv+' → Lv.'+(lv+1)+'　必要なお金：💰 '+cost+'</p><button class="primary" data-upgrade-lesson="'+k+'" '+((state.money||0)<cost||lv>=10?'disabled':'')+'>'+(lv>=10?'最大レベル':'Lv.'+(lv+1)+'に上げる')+'</button></div></div>';}).join('');
 $('screen-upgrade').innerHTML='<div class="section-head"><div class="eyebrow">TRAINING & ENHANCEMENT</div><h2>育成強化ルーム</h2><p>ボーカル・ダンス・表現の3種類のレッスンを強化しよう。それぞれ最大Lv.10まで強化できるよ。</p></div><div class="section-title"><h3>💰 '+(state.money||0)+'　🎟️ '+(state.tickets||0)+'　💎 '+state.jewels+'</h3><small>通常レッスン最大 Lv.10</small></div><div class="action-grid">'+normalCards+'</div>';
}
function gachaPool(){return costumes.filter(c=>c.id!=='uniform');}
const GACHA_RATES={SSR:3,SR:17,R:80};
function gachaCostumeRate(costume,pool){const count=pool.filter(c=>c.rarity===costume.rarity).length;return count?GACHA_RATES[costume.rarity]/count:0;}
function drawGachaCostume(pool){
 const roll=Math.random()*100;
 const rarity=roll<GACHA_RATES.SSR?'SSR':roll<GACHA_RATES.SSR+GACHA_RATES.SR?'SR':'R';
 const candidates=pool.filter(c=>c.rarity===rarity);
 if(!candidates.length)return pool[Math.floor(Math.random()*pool.length)];
 return candidates[Math.floor(Math.random()*candidates.length)];
}
function renderGacha(){
 state.costumeCoins=Number(state.costumeCoins)||0;
 const pool=gachaPool();
 const rarityRows=['SSR','SR','R'].map(rarity=>'<tr><th>'+rarity+'</th><td>'+GACHA_RATES[rarity].toFixed(2)+'%</td></tr>').join('');
 const itemRows=pool.map(c=>'<tr><th>'+esc(c.name)+'</th><td>'+c.rarity+'</td><td>'+gachaCostumeRate(c,pool).toFixed(2)+'%</td></tr>').join('');
 $('screen-gacha').innerHTML='<div class="section-head"><div class="eyebrow">COSTUME GACHA</div><h2>衣装ガチャ</h2><p>チケットを使って新しい衣装を獲得しよう。すでに持っている衣装が出た場合はレア度に応じた衣装コインに変換される。</p></div><div class="gacha-stage"><div class="gacha-stage-art">✧</div><div class="eyebrow">ÉTOILE COSTUME COLLECTION</div><h2>新しい輝きを、その手に。</h2><div class="gacha-banner">✦　COSTUME COLLECTION　✦</div><p>所持チケット：<strong>'+(state.tickets||0)+'</strong> 枚　／　ジュエル：<strong>'+state.jewels+'</strong>　／　衣装コイン：<strong>'+state.costumeCoins+'</strong></p><div class="gacha-actions"><button class="primary" data-gacha '+((state.tickets||0)<1?'disabled':'')+'>1回ガチャを引く　🎟️ ×1</button><button class="secondary" data-buy-ticket '+(state.jewels<35?'disabled':'')+'>チケット交換　💎35</button></div><button class="secondary" type="button" data-gacha-rates aria-expanded="false">提供割合</button><div id="gachaRatesPanel" class="gacha-info card" hidden><h3>提供割合</h3><p>1回ごとの抽選確率です。レアリティ抽選後、そのレアリティに含まれる衣装から均等に1種類を抽選します。</p><h4>レアリティ別</h4><table><thead><tr><th>レアリティ</th><th>提供割合</th></tr></thead><tbody>'+rarityRows+'</tbody></table><h4>衣装別</h4><table><thead><tr><th>衣装名</th><th>レアリティ</th><th>提供割合</th></tr></thead><tbody>'+itemRows+'</tbody></table><p>・1回につきチケット1枚を消費します。チケットはジュエル35個で1枚交換できます。<br>・「はじまりの制服」は抽選対象外です。<br>・同じ衣装が重複して当選する場合があります。重複時はSSR：衣装コイン30枚、SR：18枚、R：8枚に変換されます。<br>・現在、回数による確定枠や天井はありません。<br>・開催期間の設定はなく、常設のガチャです。</p></div><div id="gachaResult" class="notice" style="display:none"></div></div><div class="gacha-info card"><h3>ガチャについて</h3><p>衣装が重複した場合はレア度に応じた衣装コインに変換されるよ。</p></div>';
}
function renderCloset(){
 const owned=costumes.filter(c=>state.closet.includes(c.id));
 const rarityOrder={SSR:0,SR:1,R:2,N:3};
 const sorted=[...owned].sort((a,b)=>{
  if(closetSort==='rarity')return (rarityOrder[a.rarity]??9)-(rarityOrder[b.rarity]??9)||a.name.localeCompare(b.name,'ja');
  if(closetSort==='name')return a.name.localeCompare(b.name,'ja');
  return costumes.indexOf(a)-costumes.indexOf(b);
 });
 const sortButton=(value,label)=>'<button type="button" class="'+(closetSort===value?'primary':'secondary')+'" data-closet-sort="'+value+'">'+label+'</button>';
 $('screen-closet').innerHTML='<div class="section-head"><div class="eyebrow">COSTUME COLLECTION</div><h2>衣装ルーム</h2><p>所持している衣装を確認できるよ。着用する衣装は活動開始前の準備画面で選べるよ。</p></div><div class="closet-sort-controls"><span class="subcopy">並び替え：</span>'+sortButton('default','初期順')+sortButton('rarity','レア度順')+sortButton('name','名前順')+'</div><div class="closet-grid">'+sorted.map(c=>'<div class="costume-card '+(state.equipped===c.id?'equipped':'')+'"><div class="costume-art">'+c.emoji+'</div><span class="rarity">'+c.rarity+'</span><h3>'+c.name+'</h3><p>'+c.desc+'</p><p class="subcopy">'+(state.equipped===c.id?'現在の育成で選択中':(c.owner?'アイドル固有衣装':'未装備'))+'</p></div>').join('')+'</div><div class="notice">衣装レベル・スキル強化はありません。固有SSRの効果は、対応するアイドルがその衣装を着用している場合のみ発動します。</div>';
}
function totalPower(){return Math.round((state.stats.vocal+state.stats.dance+state.stats.charm)/3+state.stats.bond*.18);}
function rivalPower(){return 25+Math.min(45,state.day*5);}
function esc(s){return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');}
function addLog(icon,text){state.logs.push({icon,text});if(state.logs.length>30)state.logs.shift();}
function applyChoice(key,amount,text){if(key==='fans')state.fans+=amount;else if(key==='jewels')state.jewels+=amount;else state.stats[key]=clamp(state.stats[key]+amount);addLog(key==='fans'?'💗':key==='bond'?'♡':'✦',text);save();}
function beginDay(){if(!state.productionActive)return;prepareLessonDay(state);state.sessionStarted=true;state.liveAttempted=false;state.liveScore=0;battle=null;pendingEvent=null;save();showScreen('plan');renderPlan();toast('DAY '+state.day+' 開始！');}
function showEvent(ev){const overlay=$('eventOverlay');if(!overlay||!ev)return;overlay.hidden=false;$('eventKicker').textContent='UNEXPECTED EVENT · DAY '+state.day;$('eventIcon').textContent=ev.icon;$('eventTitle').textContent=ev.title;$('eventBody').textContent=ev.body;$('eventChoices').innerHTML=ev.choices.map((c,i)=>'<button class="choice-btn" data-event-choice="'+i+'">'+['A','B','C'][i]+'　'+c[0]+'</button>').join('');overlay.classList.add('show');sfx('event');}
function chooseEvent(i){if(!pendingEvent)return;const c=pendingEvent.choices[i];applyChoice(c[1],c[2],c[3]);const overlay=$('eventOverlay');overlay?.classList.remove('show');if(overlay)overlay.hidden=true;pendingEvent=null;renderHome();toast('イベント結果：ステータスが変化した！');}
function useAction(approach='steady'){
 if(!state.productionActive||state.ending||state.dayActivityDone||state.lessonPhase!=='lesson'||state.actions<=0)return;
 if(!spendTrainingStamina(LESSON_STAMINA_COST)){toast('体力が足りないよ。休息して回復しよう。');return;}
 const key=state.lessonSchedule?.[state.lessonIndex];if(!key)return;
 const lv=(state.lessonLevels||{})[key]||1,base=6+lv;
 let gain=base,detail='',bondAdded=0;
 if(approach==='challenge'){const success=Math.random()<.55;gain=success?15:1;detail=success?'挑戦成功！':'挑戦失敗……';}
 else if(approach==='bond'){gain=2;bondAdded=state.stats.bond<50?2:state.stats.bond<80?1:0;state.stats.bond=clamp(state.stats.bond+bondAdded);detail='絆 +'+bondAdded;}
 else{approach='steady';detail='安定した成長';}
 state.stats[key]=clamp(state.stats[key]+gain);state.money=(state.money||0)+20;
 addLog(lessonIcons[key],idols[state.idol].name+'が'+lessonLabels[key]+'レッスン！ '+(approach==='challenge'?detail+' ':'')+statName(key)+' +'+gain+(approach==='bond'?'、絆 +'+bondAdded:'')+'。');
 state.lessonIndex++;state.actions=0;state.prepPoints=(state.prepPoints||0)+2;state.lessonPhase='complete';state.supportHand=[];state.dayActivityDone=true;missionProgress('actions');missionProgress('activity');
 sfx('card');save();renderPlan();renderHome();
 toast('レッスン完了！ 準備ポイント +2。');
 setTimeout(()=>offerDayEnd(),450);
}
function offerDayEnd(){if(state.ending||!state.productionActive||state.day>=7)return;const existing=document.querySelector('#dayEndModal');if(existing)return;const modal=document.createElement('div');modal.id='dayEndModal';modal.className='overlay show';modal.innerHTML='<div class="modal event-modal"><div class="eyebrow">DAY '+state.day+' COMPLETE</div><h2>今日の活動、おつかれさま！</h2><p class="modal-lead">体力 '+state.trainingStamina+' / '+trainingStaminaMax()+' · 準備ポイント '+(state.prepPoints||0)+'</p><div class="choice-stack"><button class="primary" data-next-day>次の日へ →</button><button class="secondary" data-close-day-end>画面に戻る</button></div></div>';document.body.appendChild(modal);}
function nextDay(){if(!state.productionActive||state.day>=6)return;const m=$('dayEndModal');if(m)m.remove();state.day++;beginDay();}
function showFestivalEnding(){
 state.productionActive=false;state.ending=true;
 const hasFestivalResult=Number.isFinite(state.festivalScore)&&Number.isFinite(state.festivalRivalScore);
 const score=hasFestivalResult?state.festivalScore:(battle?.mode==='festival'?battle.player:totalPower()+Math.floor(state.fans/10)+(state.liveScore||0));
 const rival=hasFestivalResult?state.festivalRivalScore:(battle?.mode==='festival'?battle.rival:FESTIVAL_RIVAL_TARGET);
 state.won=hasFestivalResult?!!state.festivalWon:(battle?.mode==='festival'?!!battle.won:score>=rival);
 let updated=getFairyMeta();
 if(!state.festivalRewardClaimed){
  state.money=(state.money||0)+(state.won?500:250);state.tickets=(state.tickets||0)+(state.won?3:1);
  state.costumeCoins=(Number(state.costumeCoins)||0)+(state.won?20:5);
  updated=saveFairyMeta({xp:updated.xp+(state.won?100:50)});
  state.fairyLevel=updated.level;state.fairyXp=updated.xp;state.festivalRewardClaimed=true;
 }else{updated=getFairyMeta();state.fairyLevel=updated.level;state.fairyXp=updated.xp;}
 save();
 $('screen-home').innerHTML='<div class="eyebrow">FINAL AUDITION</div><div class="ending-card"><div class="end-icon">'+(state.won?'🏆':'🌠')+'</div><h2>'+(state.won?'あなたたちが、学園の星になった！':'悔しさは、次のステージへの光。')+'</h2><p>7日間の努力、選んだ物語、仲間との絆。すべてを込めたステージの結果は……<br><strong>'+score+' pt vs '+rival+' pt</strong><br>'+(state.won?'観客の歓声が響き渡る。凛音は悔しそうに笑って、あなたに手を差し出した。「次は絶対に負けないから」':'凛音のステージには届かなかった。でも、相棒はあなたの手をぎゅっと握った。「ここで終わりじゃない。もう一度、挑戦しよう」')+'</p><div class="notice"><strong>妖精 Lv.'+updated.level+'</strong><p>オーディション経験値 '+updated.xp+' EXP（'+(state.won?'+100':' +50')+'） · 衣装コイン +'+(state.won?20:5)+'</p><small>妖精Lvは全アイドルで共有。Lvが上がると、次の活動開始時の全能力とライブカードが強化されるよ。</small></div><div class="stats-grid">'+statusCard('vocal','♫')+statusCard('dance','♧')+statusCard('charm','✧')+statusCard('bond','♡')+'</div><div class="choice-stack"><button class="secondary" data-return-home>ホームへ戻る</button><button class="primary" data-restart>育成を引き継いで周回する ↻</button></div></div>';
 document.querySelectorAll('.screen').forEach(el=>{const active=el.id==='screen-home';el.classList.toggle('active',active);el.style.display=active?'block':'none';el.setAttribute('aria-hidden',String(!active));});
 document.querySelectorAll('[data-screen]').forEach(el=>{const active=el.dataset.screen==='home';el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
 toast(state.won?'オーディション合格！ 妖精Lvと衣装コインを獲得！':'オーディション終了。経験を持ち帰って、次の挑戦へ。');sfx(state.won?'win':'event');
}
const cardPool=[
 {name:'サビで勝負！',type:'vocal',icon:'🎤',base:12,desc:'歌唱力で観客をつかむ'},
 {name:'キレキレターン',type:'dance',icon:'💃',base:12,desc:'ダンスで魅せる'},
 {name:'視線を独り占め',type:'charm',icon:'✨',base:12,desc:'表現力で惹きつける'},
 {name:'ハーモニー',type:'vocal',icon:'♫',base:9,desc:'安定した歌声'},
 {name:'フォーメーション',type:'dance',icon:'❖',base:9,desc:'息の合った動き'},
 {name:'ファンサービス',type:'charm',icon:'♡',base:9,desc:'観客の心をつかむ'}
];
function drawHand(turn=0){
 const extra={'voice-note':{name:'ボーカル強化カード',type:'vocal',icon:'🎤',base:18,desc:'獲得したスキルカード。'},'dance-step':{name:'ステップアップカード',type:'dance',icon:'💃',base:18,desc:'獲得したスキルカード。'},'charm-light':{name:'スポットライトカード',type:'charm',icon:'✨',base:18,desc:'獲得したスキルカード。'}};const pool=cardPool.concat((state.ownedSkillCards||[]).map(id=>extra[id]).filter(Boolean));
 return Array.from({length:3},()=>{const c={...pool[Math.floor(Math.random()*pool.length)]};
  if(hasEquippedSignature('mirai')&&c.type==='vocal')c.base+=(battle.miraiVocalBonus||5);
  if(hasEquippedSignature('komugi')&&c.type==='dance'){
   const finalBonus=turn===battle.turnCount-1?2:0;
   c.base+=(battle.komugiDanceBonus||0)+finalBonus;
  }
  return c;
 });
}
function setBattleEffect(icon,title,detail){
 if(!battle)return;
 const token=(battle.effectToken||0)+1;battle.effectToken=token;battle.effect={icon,title,detail};
 setTimeout(()=>{if(battle&&battle.effectToken===token){battle.effect=null;renderLive();}},1500);
}
function prepareBattleTurn(){
 const type=liveTurnType(battle.turn,battle.turnTypes);battle.turnType=type;battle.playsThisTurn=0;battle.maxPlaysThisTurn=1;
 if(type==='vocal'&&hasEquippedSignature('mirai')&&(battle.miraiVocalTurnBoosts||0)<2){
  battle.miraiVocalBonus=Math.min(15,(battle.miraiVocalBonus||5)+5);
  battle.miraiVocalTurnBoosts=(battle.miraiVocalTurnBoosts||0)+1;
  if(battle.miraiVocalTurnBoosts>1)setBattleEffect('🍒','淡恋チェリー','ボーカルカードの獲得点がさらに +5！ 強化は以降の手札にも永続するよ。');
 }
 if(hasEquippedSignature('komugi'))battle.komugiDanceBonus=Math.min(20,(battle.komugiDanceBonus||0)+2);
 battle.hand=drawHand(battle.turn);battle.selectedCardIndex=-1;battle.cardSelectionPending=false;
 if(type==='charm'&&hasEquippedSignature('reika')&&!battle.reikaSkillUsed){
  battle.hand.push({name:'完璧主義',type:'charm',icon:'🦋',base:15,desc:'基礎15pt。30%の確率でさらに+5pt。使用すると、このターンにもう1枚使える。',special:'reika'});
  battle.maxPlaysThisTurn=2;battle.reikaSkillUsed=true;
  battle.log='ビジュアルターン！「完璧主義」が手札に加わった。カードを2枚使えるよ。';
  setBattleEffect('🦋','蝶の舞','完璧主義が手札に加わった！ このターンはカードを2枚使える。');
 }else{
  battle.log=LIVE_TURN_LABELS[type]+'ターン！全分野からランダムに引いた3枚から選ぼう。';
  if(hasEquippedSignature('komugi')&&battle.hand.some(card=>card.type==='dance'))setBattleEffect('🌻','輝く向日葵ワンピース','ダンスカードの獲得点が上昇！');
 }
}
function startLive(isFestival=false){
 if(!state.productionActive){toast('活動を始めてね。');return;}
 if(!isFestival){toast('オーディションは7日目の最終準備後に行うよ。');return;}
 if(state.day!==7||state.festivalBattleStarted){toast('最終オーディションは7日目に1回だけ参加できるよ。');return;}
 state.festivalBattleStarted=true;
 state.skillUses={reika:0};missionProgress('live');missionProgress('activity');
 const turnCount=festivalTurnCount;
 battle={mode:'festival',turn:0,turnCount,rivalTarget:FESTIVAL_RIVAL_TARGET,player:0,rival:0,combo:0,lastType:null,hand:[],waiting:false,finished:false,won:false,reikaSkillUsed:false,miraiVocalBonus:5,miraiVocalTurnBoosts:0,komugiDanceBonus:0,turnTypes:createFinalTurnSequence(state.stats,idols[state.idol]?.special||'vocal'),log:'3枚のカードから1枚選ぼう。'};
 prepareBattleTurn();
 if(hasEquippedSignature('mirai'))setBattleEffect('🍒','淡恋チェリー','スキル発動！オーディション中、ボーカルカードの獲得点 +5！ ボーカルターン開始時は手札のボーカルカードがさらに +5！（2回まで）');
 save();sfx('live');renderLive();
}
function playCard(i){
 if(!battle||battle.finished||battle.waiting||battle.cardSelectionPending)return;
 if((Number(state.trainingStamina)||0)<LIVE_CARD_STAMINA_COST){toast('体力が足りないよ。ターンをスキップして回復しよう。');return;}
 const activeBattle=battle;
 if(!activeBattle.hand[i])return;
 activeBattle.cardSelectionPending=true;
 activeBattle.selectedCardIndex=i;
 renderLive();
 setTimeout(()=>{if(battle!==activeBattle)return;activeBattle.cardSelectionPending=false;resolvePlayCard(i);},280);
 }
 function resolvePlayCard(i){
 if(!battle||battle.finished||battle.waiting)return;
 const c=battle.hand[i];if(!c)return;
 if(!spendTrainingStamina(LIVE_CARD_STAMINA_COST))return;
 const stat=state.stats[c.type]||0;
 const costume=costumes.find(x=>x.id===state.equipped);
 const isReikaSpecial=c.special==='reika';
 let points=isReikaSpecial?c.base:c.base+Math.floor(stat*.42)+Math.floor(state.stats.bond*.12);
 if(!isReikaSpecial){
  if(!['starter-mirai','starter-reika','starter-komugi'].includes(costume?.id))points+=(costume?.bonus||0);
  points+=Math.max(0,getFairyMeta().level-1)*2;
 }
 let comboText='';
 if(isReikaSpecial&&Math.random()<.3){points+=5;comboText+=' 完璧主義が発動！ +5pt';}
 if(isReikaSpecial)setBattleEffect('🦋','蝶の舞','完璧主義を発動！'+(points>=20?' 追加 +5pt！':' 15pt獲得！'));
 if(c.type===battle.turnType)points=Math.floor(points*1.5);
 if(battle.lastType===c.type){const bonus=5+battle.combo*3;points+=bonus;battle.combo++;comboText+=' コンボ +'+bonus+'pt！';}
 else if(battle.lastType){battle.combo=0;}
 battle.lastType=c.type;battle.player+=points;
 if(battle.playsThisTurn===0){
  const target=battle.rivalTarget;
  const rival=Math.floor(target/battle.turnCount)+(battle.turn<target%battle.turnCount?1:0);
  battle.rival+=rival;
 }
 battle.hand.splice(i,1);battle.playsThisTurn++;battle.selectedCardIndex=-1;
 battle.log=c.name+'！ '+points+'pt獲得。'+(comboText||'')+(battle.playsThisTurn<battle.maxPlaysThisTurn?' あと1枚カードを使えるよ。':'');
 if(battle.playsThisTurn>=battle.maxPlaysThisTurn||!battle.hand.length){
  battle.waiting=true;
  if(battle.turn>=battle.turnCount-1){
   battle.finished=true;
   battle.finalScore=battle.mode==='festival'?totalPower()+Math.floor(state.fans/10)+battle.player:battle.player;
   battle.won=battle.finalScore>=battle.rival;
   const fans=battle.won?25:10,jewels=battle.won?30:20;
   state.fans+=fans;state.jewels+=jewels;state.money=(state.money||0)+(battle.won?180:100);
   state.tickets=(state.tickets||0)+(battle.won?2:1);state.stats.bond=clamp(state.stats.bond+(battle.won?3:1));
   state.liveScore=battle.player;state.liveRivalScore=battle.rival;if(battle.mode==='festival'){state.festivalBattleCompleted=true;state.festivalScore=battle.finalScore;state.festivalRivalScore=battle.rival;state.festivalWon=battle.won;}battle.rewardFans=fans;battle.rewardJewels=jewels;
   addLog(battle.won?'🏆':'♫','ライブ結果：'+(battle.won?'勝利':'惜敗')+'。ファン +'+fans+'、ジュエル +'+jewels+'。');
   save();sfx(battle.won?'win':'event');
  }
 }else{sfx('card');}
 save();renderLive();$('jewelCount').textContent=state.jewels;$('fanCount').textContent=state.fans;
}
function skipBattleTurn(){if(!battle||battle.finished||battle.waiting||battle.cardSelectionPending||state.trainingStamina>=LIVE_CARD_STAMINA_COST)return;if(battle.playsThisTurn===0){const t=battle.rivalTarget,r=Math.floor(t/battle.turnCount)+(battle.turn<t%battle.turnCount?1:0);battle.rival+=r;}recoverTrainingStamina(TURN_SKIP_STAMINA_RECOVERY);battle.log='体力が尽きたため、このターンをスキップ。体力が '+TURN_SKIP_STAMINA_RECOVERY+' 回復した。';if(battle.turn>=battle.turnCount-1){battle.finished=true;battle.finalScore=totalPower()+Math.floor(state.fans/10)+battle.player;battle.won=battle.finalScore>=battle.rival;const fans=battle.won?25:10,jewels=battle.won?30:20;state.fans+=fans;state.jewels+=jewels;state.money=(state.money||0)+(battle.won?180:100);state.tickets=(state.tickets||0)+(battle.won?2:1);state.stats.bond=clamp(state.stats.bond+(battle.won?3:1));state.liveScore=battle.player;state.festivalBattleCompleted=true;state.festivalScore=battle.finalScore;state.festivalRivalScore=battle.rival;state.festivalWon=battle.won;battle.rewardFans=fans;battle.rewardJewels=jewels;}else{battle.turn++;prepareBattleTurn();}save();renderLive();}
 function finishCardTurn(){
 if(!battle||!battle.waiting)return;
 if(battle.finished){if(state.day>=7&&state.actions<=0&&!state.ending){renderLive();return;}return;}
 battle.turn++;battle.waiting=false;prepareBattleTurn();save();renderLive();
}
function pullGacha(){if(!state.tickets)state.tickets=0;if(state.tickets<1){toast('チケットがないよ。ジュエルで交換できるよ。');return;}state.tickets--;state.costumeCoins=Number(state.costumeCoins)||0;const pool=gachaPool();const c=drawGachaCostume(pool);let message='';if(state.closet.includes(c.id)){const reward=c.rarity==='SSR'?30:c.rarity==='SR'?18:8;state.costumeCoins+=reward;message='かぶり：'+c.emoji+' '+c.name+'。衣装コイン +'+reward+'に変換！';}else{state.closet.push(c.id);message='新衣装GET！ '+c.emoji+' '+c.name+'（'+c.rarity+'）';sfx(c.rarity==='SSR'?'rare':'win');}save();renderGacha();const res=$('gachaResult');res.style.display='block';res.textContent=message;$('jewelCount').textContent=state.jewels;toast(message);}

function openProductionPreparation(){
 if(!state||!state.prologueSeen){toast('まず最初の物語を読んでね。');return;}
 preparation.idol=PLAYABLE_IDOLS.includes(state.idol)?state.idol:'mirai';
 preparation.item='vocal';
 preparation.costume=costumes.some(c=>c.id===state.equipped&&state.closet.includes(c.id)&&(!c.owner||c.owner===preparation.idol))?state.equipped:'uniform';
 renderPreparation();
 $('productionPrepOverlay').classList.add('show');
}
function renderPreparation(){
 const id=PLAYABLE_IDOLS.includes(preparation.idol)?preparation.idol:'mirai';preparation.idol=id;
 const picks=PLAYABLE_IDOLS.map(key=>[key,idols[key]]).map(([key,x])=>'<button class="prep-idol '+(key===id?'selected':'')+'" data-prep-idol="'+key+'"><span>'+x.emoji+'</span><strong>'+x.name+'</strong><small>'+x.role+'</small></button>').join('');
 const owned=costumes.filter(x=>x.id==='uniform'||state.closet.includes(x.id)).filter(x=>!x.owner||x.owner===id);
 const costumeOptions=owned.map(x=>'<option value="'+x.id+'" '+(preparation.costume===x.id?'selected':'')+'>'+x.name+'（'+x.rarity+'）</option>').join('');
 $('productionPrepContent').innerHTML='<div class="eyebrow">FAIRY SUPPORT PREPARATION</div><h2>活動の準備</h2><p class="prep-lead">今回の7日間を一緒に歩むアイドルと、最初に持ち込むアイテムを選ぼう。</p><h3>1. 一緒に活動するアイドル</h3><div class="prep-idols">'+picks+'</div><h3>2. 着用する衣装</h3><select id="prepCostume" class="prep-select">'+costumeOptions+'</select><h3>3. 持ち込むサポートアイテム</h3><div class="prep-items"><button class="prep-item '+(preparation.item==='vocal'?'selected':'')+'" data-prep-item="vocal">🎤 <b>ボーカルノート</b><small>開始時に歌唱力 +5</small></button><button class="prep-item '+(preparation.item==='dance'?'selected':'')+'" data-prep-item="dance">✦ <b>ステップガイド</b><small>開始時にダンス +5</small></button><button class="prep-item '+(preparation.item==='charm'?'selected':'')+'" data-prep-item="charm">✧ <b>表現のミラー</b><small>開始時に表現力 +5</small></button></div><div class="prep-actions"><button class="secondary" data-close-prep>戻る</button><button class="primary" data-confirm-production>この内容で活動開始！</button></div>';
 $('prepCostume')?.addEventListener('change',e=>preparation.costume=e.target.value);
 $('productionPrepContent').querySelectorAll('[data-prep-idol]').forEach(b=>b.addEventListener('click',()=>{preparation.idol=b.dataset.prepIdol;preparation.costume='uniform';renderPreparation();}));
 $('productionPrepContent').querySelectorAll('[data-prep-item]').forEach(b=>b.addEventListener('click',()=>{preparation.item=b.dataset.prepItem;renderPreparation();}));
 $('productionPrepContent')?.querySelector('[data-close-prep]')?.addEventListener('click',()=>$('productionPrepOverlay').classList.remove('show'));
 $('productionPrepContent')?.querySelector('[data-confirm-production]')?.addEventListener('click',startProduction);
}
function openProductionMenu(){if(!state?.productionActive)return;let modal=$('productionMenuModal');if(!modal){modal=document.createElement('div');modal.id='productionMenuModal';modal.className='overlay';modal.innerHTML='<div class="modal production-menu-modal"><div class="eyebrow">ACTIVITY MENU</div><h2>育成メニュー</h2><p class="modal-lead">育成を終了するとホームに戻るよ。途中でリタイアしても、開始時に消費したスタミナは戻らないよ。</p><div class="choice-stack"><button class="danger" data-retire-production>育成をリタイアしてホームへ戻る</button><button class="secondary" data-close-production-menu>育成を続ける</button></div></div>';document.body.appendChild(modal);modal.querySelector('[data-close-production-menu]').addEventListener('click',()=>modal.classList.remove('show'));modal.querySelector('[data-retire-production]').addEventListener('click',retireProduction);}modal.classList.add('show');}
function retireProduction(){if(!state?.productionActive)return;const modal=$('productionMenuModal');if(modal)modal.classList.remove('show');state.productionActive=false;state.ending=false;state.retired=true;state.retiredAt=Date.now();save();battle=null;pendingEvent=null;syncProductionNavigation();renderHome();showScreen('home');toast('育成をリタイアしたよ。スタミナは消費済みのままだよ。');}
function startProduction(){
 const old=state, idol=preparation.idol, name=old.name||old.fairyName||'ルミ';
 recoverStamina();if((Number(old.stamina)||0)<1){toast('スタミナが足りないよ。30分ごとに1回復するよ。');renderHome();return;}
 const next=freshState(name,idol);
 next.stamina=Math.max(0,(Number(old.stamina)||0)-1);next.staminaUpdatedAt=old.staminaUpdatedAt||Date.now();
 next.trainingStamina=trainingStaminaMax(next);next.productionActive=true;next.prologueSeen=true;next.runCount=(old.runCount||0)+(old.productionActive?0:1);
 next.jewels=old.jewels??100;next.money=old.money??500;next.tickets=old.tickets??1;next.costumeCoins=Number(old.costumeCoins)||0;
 next.closet=[...new Set(old.closet||['uniform'])];next.lessonLevels={...(old.lessonLevels||{vocal:1,dance:1,charm:1})};
 next.lifetimeFans=old.lifetimeFans||old.fans||0;next.equipped=preparation.costume;
 if(!next.closet.includes(preparation.costume))next.closet.push(preparation.costume);
 next.stats[preparation.item]=clamp(next.stats[preparation.item]+5);
 next.logs=[{icon:'✦',text:'活動開始！ '+idols[idol].name+'と7日間の挑戦へ。'}];
 next.day=1;next.weekLessonSchedule=null;next.prepPoints=0;next.ownedSkillCards=Array.isArray(old.ownedSkillCards)?old.ownedSkillCards:[];next.prepItems=[];next.restUsedDays=[];prepareLessonDay(next);next.eventDays=[];next.ending=false;next.won=false;next.liveAttempted=false;next.liveScore=0;next.festivalBattleStarted=false;
 state=next;localStorage.setItem(ACTIVE_IDOL_KEY,idol);save();battle=null;pendingEvent=null;
 $('productionPrepOverlay').classList.remove('show');
 syncProductionNavigation();
 renderPlan();renderLive();showScreen('plan');toast('7日間の活動が始まったよ！');
}


function updateDeveloperButton(){['developerModeToggle','developerModeToggleSetup'].forEach(id=>{const button=$(id);if(button){button.textContent=developerMode?'開発者モード ON':'開発者モード';button.setAttribute('aria-pressed',String(developerMode));}});}
function renderDeveloperScreens(screen='home'){if(!state)return;syncProductionNavigation();renderHome();renderPlan();renderUpgrade();renderStory();renderLive();renderGacha();renderCloset();showScreen(screen);}
function renderDeveloperPanel(){
 let panel=$('developerModePanel');
 if(!panel){panel=document.createElement('div');panel.id='developerModePanel';panel.className='overlay';document.body.appendChild(panel);}
 const active=state?.productionActive?'育成中':'育成前';
 panel.innerHTML='<div class="modal" style="width:min(760px,100%);max-height:86vh;overflow:auto"><div class="eyebrow">ÉTOILE ACADEMY · DEVELOPER MODE</div><h2>開発者モード</h2><p class="modal-lead">ここでの変更はテスト用データだけに保存されるよ。通常のセーブデータには反映されないよ。</p><div class="card"><strong>テスト状況</strong><p class="subcopy">'+active+' · DAY '+state.day+' · 行動 '+state.actions+' · ジュエル '+state.jewels+' · 所持金 '+(state.money||0)+'</p></div><div class="section-title"><h3>データ操作</h3></div><div class="action-grid"><button class="secondary" data-dev-action="add-jewels">ジュエル +1,000</button><button class="secondary" data-dev-action="add-money">所持金 +10,000</button><button class="secondary" data-dev-action="add-tickets">チケット +10</button><button class="secondary" data-dev-action="restore-stamina">スタミナ全回復</button><button class="secondary" data-dev-action="max-stats">全パラメータ 100</button><button class="secondary" data-dev-action="max-lessons">通常レッスン全Lv.10</button><button class="secondary" data-dev-action="unlock-costumes">全衣装解放</button></div><div class="section-title"><h3>進行・画面テスト</h3></div><div class="action-grid"><button class="secondary" data-dev-action="begin-production">育成状態を開始</button><button class="secondary" data-dev-action="day-one">DAY 1にする</button><button class="secondary" data-dev-action="day-seven">DAY 7にする</button><button class="secondary" data-dev-action="reset-actions">行動回数を2に戻す</button><button class="secondary" data-dev-action="random-event">イベントを表示</button><button class="secondary" data-dev-action="replay-prologue">プロローグ再生</button><button class="secondary" data-dev-action="final-audition">最終オーディションへ</button><button class="secondary" data-dev-action="go-home">ホーム画面</button><button class="secondary" data-dev-action="go-plan">育成画面</button><button class="secondary" data-dev-action="go-live">オーディション画面</button><button class="secondary" data-dev-action="go-upgrade">強化ルーム</button><button class="secondary" data-dev-action="go-story">ストーリー画面</button><button class="secondary" data-dev-action="go-gacha">ガチャ画面</button><button class="secondary" data-dev-action="go-closet">衣装ルーム</button></div><div class="choice-stack"><button class="danger" data-dev-action="reset-test">テスト用データを初期化</button><button class="secondary" data-dev-action="close">閉じる</button><button class="primary" data-dev-action="exit">開発者モードを終了して通常データへ戻る</button></div></div>';
 panel.classList.add('show');
}
function toggleDeveloperMode(){
 if(developerMode){
  if(!state){state=freshState();state.prologueSeen=true;state.productionActive=true;prepareLessonDay(state);save();}
  $('setupOverlay').classList.remove('show');renderDeveloperScreens(state.productionActive?'plan':'home');renderDeveloperPanel();return;
 }
 let testState=state?JSON.parse(JSON.stringify(state)):freshState();
 if(!state){testState.prologueSeen=true;testState.productionActive=true;prepareLessonDay(testState);$('setupOverlay').classList.remove('show');}
 developerMode=true;sessionStorage.setItem('etoile-academy-dev-mode','on');state=testState;
 try{localStorage.setItem(DEV_SAVE_KEY,JSON.stringify(state));}catch(e){}
 updateDeveloperButton();renderDeveloperScreens(state.productionActive?'plan':'home');renderDeveloperPanel();toast('開発者モードに切り替えたよ。通常データは保護されているよ。');
}
function exitDeveloperMode(){
 const panel=$('developerModePanel');if(panel)panel.classList.remove('show');
 $('eventOverlay')?.classList.remove('show');$('productionPrepOverlay')?.classList.remove('show');
 developerMode=false;sessionStorage.removeItem('etoile-academy-dev-mode');state=loadState();battle=null;pendingEvent=null;updateDeveloperButton();
 if(state&&state.stats){renderHome();renderPlan();renderUpgrade();renderStory();renderLive();renderGacha();renderCloset();showScreen(state.productionActive?'plan':'home');}
 else{document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));prepareIntro();}
 toast('通常のセーブデータに戻ったよ。');
}
function handleDeveloperAction(action){
 if(!developerMode||!state)return;
 const close=()=>{const p=$('developerModePanel');if(p)p.classList.remove('show');};
 if(action==='close'){close();return;}
 if(action==='exit'){exitDeveloperMode();return;}
 if(action==='add-jewels')state.jewels=(Number(state.jewels)||0)+1000;
 else if(action==='add-money')state.money=(Number(state.money)||0)+10000;
 else if(action==='add-tickets')state.tickets=(Number(state.tickets)||0)+10;
 else if(action==='restore-stamina'){state.trainingStamina=trainingStaminaMax();}
 else if(action==='max-stats'){['vocal','dance','charm','bond'].forEach(k=>state.stats[k]=100);}
 else if(action==='max-lessons'){state.lessonLevels={vocal:10,dance:10,charm:10};}
 else if(action==='unlock-costumes'){state.closet=[...new Set([...state.closet,...costumes.map(c=>c.id)])];}
 else if(action==='begin-production'){state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=Math.max(1,Math.min(7,state.day||1));prepareLessonDay(state);state.liveAttempted=false;battle=null;}
 else if(action==='day-one')state.day=1;
 else if(action==='day-seven')state.day=7;
 else if(action==='reset-actions'){prepareLessonDay(state);state.liveAttempted=false;battle=null;}
 else if(action==='random-event'){const ev=eventPool[Math.floor(Math.random()*eventPool.length)];pendingEvent=ev;close();save();showEvent(ev);return;}
 else if(action==='replay-prologue'){close();save();showPrologue('story');return;}
 else if(action==='final-audition'){state.productionActive=true;state.prologueSeen=true;state.ending=false;state.day=7;state.actions=0;state.liveAttempted=false;battle=null;close();save();renderDeveloperScreens('live');return;}
 else if(action.startsWith('go-')){const screen=action.slice(3);close();renderDeveloperScreens(screen);return;}
 else if(action==='reset-test'){if(!confirm('テスト用データだけを初期化する？通常データは変更されないよ。'))return;state=freshState(state.fairyName||state.name||'ルミ',state.idol||'mirai');state.prologueSeen=true;state.productionActive=true;prepareLessonDay(state);battle=null;pendingEvent=null;}
 save();renderDeveloperScreens(document.querySelector('.screen.active')?.id?.replace('screen-','')||'home');renderDeveloperPanel();
}

let dynamicDelegateBound=false;
function bindDynamic(){
 if(dynamicDelegateBound)return;
 dynamicDelegateBound=true;
 document.addEventListener('click',event=>{
  const b=event.target instanceof Element?event.target.closest('button,[data-screen]'):null;
  if(!b)return;
  if(b.matches('.idol-pick')&&$('setupOverlay')?.contains(b)){
   document.querySelectorAll('#setupOverlay .idol-pick').forEach(item=>item.classList.toggle('selected',item===b));
   renderCostumeChoices();return;
  }
  if(b.id==='beginGame'&&$('setupOverlay')?.contains(b)){
   event.preventDefault();startStorySafely();return;
  }
  if(b.matches('[data-screen]')){
   if(b.hidden||b.disabled||(state?.productionActive&&!developerMode&&!['plan','live'].includes(b.dataset.screen))||b.hasAttribute('data-production-nav')&&!(state&&state.productionActive)){syncProductionNavigation();return;}
   event.preventDefault();showScreen(b.dataset.screen);return;
  }
   if(b.hasAttribute('data-day-live')||b.hasAttribute('data-next-day')){const m=$('dayEndModal');if(m)m.remove();if(b.hasAttribute('data-day-live')){showScreen('live');renderLive();}else nextDay();return;}if(b.hasAttribute('data-close-day-end')){$('dayEndModal')?.remove();return;}if(b.hasAttribute('data-skip-turn')){skipBattleTurn();return;}
   if(b.id==='developerModeToggle'||b.id==='developerModeToggleSetup'){toggleDeveloperMode();return;}if(b.dataset.devAction){handleDeveloperAction(b.dataset.devAction);return;}
   if(b.hasAttribute('data-open-production-menu')){openProductionMenu();return;}if(b.hasAttribute('data-retire-production')){retireProduction();return;}if(b.hasAttribute('data-return-home')){if(state?.productionActive){toast('育成メニューからリタイアしてね。');return;}state.ending=false;battle=null;pendingEvent=null;save();syncProductionNavigation();showScreen('home');return;}if(b.dataset.go){showScreen(b.dataset.go);return;}if(b.dataset.prepIdol||b.dataset.prepItem){}if(b.hasAttribute('data-start-production')){openProductionPreparation();return;}if(b.dataset.homeIdol){localStorage.setItem(developerMode?DEV_HOME_IDOL_KEY:HOME_IDOL_KEY,b.dataset.homeIdol);state.homeLineIndex=0;renderHome();return;}if(b.hasAttribute('data-close-prep')){$('productionPrepOverlay').classList.remove('show');return;}if(b.hasAttribute('data-confirm-production')){startProduction();return;}if(b.hasAttribute('data-home-line')){state.homeLineIndex=((state.homeLineIndex||0)+1)%3;renderHome();return;}
  if(b.hasAttribute('data-rest-day')){restToday();return;}if(b.dataset.businessChoice){chooseBusiness(b.dataset.businessChoice);return;}if(b.hasAttribute('data-prep-recover')){buyPrepRecovery();return;}if(b.dataset.prepStat){buyPrepStat(b.dataset.prepStat);return;}if(b.dataset.prepSkill){buyPrepSkill(b.dataset.prepSkill);return;}if(b.dataset.lessonApproach){if(!state.productionActive){toast('活動開始後にレッスンできるよ。');return;}useAction(b.dataset.lessonApproach);return;}if(b.dataset.action){if(!state.productionActive){toast('活動開始後にレッスンできるよ。');return;}useAction('steady');return;}if(b.dataset.supportCard!==undefined){if(state.lessonPhase!=='support')return;const card=state.supportHand?.[Number(b.dataset.supportCard)];if(card){applySupportCard(card);toast(card.name+'でサポートしたよ！');}return;}if(b.dataset.openUpgrade){const panel=$('screen-upgrade').querySelector('[data-upgrade-panel="'+b.dataset.openUpgrade+'"]');if(panel)panel.hidden=!panel.hidden;return;}if(b.dataset.upgradeLesson){const k=b.dataset.upgradeLesson;state.lessonLevels=state.lessonLevels||{vocal:1,dance:1,charm:1};const lv=state.lessonLevels[k]||1;const cost=100*lv;if(lv>=10||state.money<cost){toast('お金が足りないか、最大レベルだよ。');return;}state.money-=cost;state.lessonLevels[k]=lv+1;save();renderUpgrade();renderPlan();toast(statName(k)+'レッスン Lv.'+(lv+1)+'！');return;}
  if(b.dataset.claimMission){claimMission(b.dataset.claimMission);return;}if(b.hasAttribute('data-claim-login')){claimLogin();return;}if(b.hasAttribute('data-read-prologue')){showPrologue('story');return;}
  if(b.dataset.readStory!==undefined){state.storyIndex=Number(b.dataset.readStory);save();renderStory();return;}
   if(b.dataset.storyChoice!==undefined){chooseStory(Number(b.dataset.storyChoice));return;}
  if(b.hasAttribute('data-next-story')){if(state.storyIndex<4){state.storyIndex++;save();renderStory();$('storyDot').classList.add('show');}return;}
  if(b.hasAttribute('data-start-live')){if(!state.productionActive){toast('活動開始後に挑戦できるよ。');return;}startLive();return;}if(b.hasAttribute('data-start-festival')){if(!state.productionActive)return;startLive(true);return;}if(b.hasAttribute('data-festival-ending')){if(!state.productionActive)return;state.ending=true;state.productionActive=false;save();showFestivalEnding();return;}
  if(b.dataset.playCard!==undefined){playCard(Number(b.dataset.playCard));return;}
  if(b.hasAttribute('data-next-turn')){finishCardTurn();return;}
  if(b.dataset.closetSort){closetSort=b.dataset.closetSort;renderCloset();return;}
  if(b.hasAttribute('data-gacha-rates')){const panel=$('gachaRatesPanel');if(panel){panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));b.textContent=panel.hidden?'提供割合':'提供割合を閉じる';}return;}if(b.hasAttribute('data-gacha')){pullGacha();return;}
  if(b.hasAttribute('data-buy-ticket')){if(state.jewels<35)return;state.jewels-=35;state.tickets=(state.tickets||0)+1;save();renderGacha();$('jewelCount').textContent=state.jewels;toast('チケットを1枚交換したよ！');return;}
  if(b.hasAttribute('data-restart')){resetToSetup();return;}
 },false);
}
function chooseStory(i){if(!state.productionActive){toast('活動中にストーリーを進められるよ。');return;}if(state.day===2&&state.dayActivityDone)return;const s=nextStoryText();if(state.storySeen.includes(state.storyIndex))return;const c=s.choices[i];if(!c)return;const key=c[1];if(key==='bold'){state.stats.vocal=clamp(state.stats.vocal+3);state.stats.charm=clamp(state.stats.charm+2);addLog('🔥','物語で強気な選択。歌唱力 +3、表現力 +2。');}else if(key==='kind'){state.stats.bond=clamp(state.stats.bond+4);state.stats.charm=clamp(state.stats.charm+2);addLog('♡','物語で思いやりを選んだ。絆 +4、表現力 +2。');}else if(key==='team'){state.stats.bond=clamp(state.stats.bond+3);state.jewels+=5;addLog('✦','仲間と作戦を立てた。絆 +3、ジュエル +5。');}else if(['vocal','dance','charm'].includes(key)){state.stats[key]=clamp(state.stats[key]+5);addLog('✦','オーディションの作戦を決めた。'+statName(key)+' +5。');}state.storySeen.push(state.storyIndex);missionProgress('story');if(state.day===2)missionProgress('activity');if(state.day===2&&!state.dayActivityDone){recoverTrainingStamina(STORY_STAMINA_RECOVERY);state.prepPoints=(state.prepPoints||0)+2;state.dayActivityDone=true;}save();renderStory();renderPlan();renderHome();toast('選択を記録したよ。');sfx('card');if(state.day===2)setTimeout(()=>offerDayEnd(),350);}
function resetToSetup(){if(developerMode){if(!confirm('テスト用データだけを初期状態に戻す？通常のセーブデータには影響しないよ。'))return;state=freshState(state?.fairyName||state?.name||'ルミ',state?.idol||'mirai');state.prologueSeen=true;state.productionActive=true;state.actions=2;save();battle=null;pendingEvent=null;renderDeveloperScreens('plan');toast('テスト用データを初期化したよ。');return;}if(state&&state.ending){const old=state;const next=freshState(old.name,old.idol);next.stamina=Math.max(0,Math.min(STAMINA_MAX,Number(old.stamina)||0));next.staminaUpdatedAt=old.staminaUpdatedAt||Date.now();next.productionActive=false;next.money=old.money||0;next.tickets=Math.max(1,old.tickets||0);next.jewels=old.jewels||0;next.closet=[...new Set(old.closet||['uniform'])];next.equipped=old.equipped||'uniform';next.costumeCoins=Number(old.costumeCoins)||0;next.lessonLevels={...(old.lessonLevels||{vocal:1,dance:1,charm:1})};next.runCount=(old.runCount||0)+1;next.lifetimeFans=(old.lifetimeFans||0)+(old.fans||0);next.logs=[{icon:'↻',text:'周回 '+next.runCount+' 開始！育成・衣装・所持品を引き継いだ。'}];state=next;battle=null;pendingEvent=null;save();document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));$('setupOverlay').classList.remove('show');renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen('home');toast('育成を引き継いで周回 '+state.runCount+' 開始！');return;}if(!confirm('セーブデータを消して最初から始める？'))return;localStorage.removeItem(SAVE_KEY);localStorage.removeItem(ACTIVE_IDOL_KEY);localStorage.removeItem(FAIRY_META_KEY);['mirai','reika','komugi'].forEach(id=>localStorage.removeItem(idolSaveKey(id)));localStorage.removeItem(SAVE_KEY+'-fairy-name');localStorage.removeItem(SAVE_KEY+'-first-idol');state=null;battle=null;pendingEvent=null;document.querySelectorAll('.screen').forEach(el=>el.classList.remove('active'));$('setupOverlay').classList.add('show');$('playerName').value='ひかり';document.querySelectorAll('.idol-pick').forEach(b=>b.classList.toggle('selected',b.dataset.idol==='mirai'));}
function renderCostumeChoices(){
 const validIds=['mirai','reika','komugi'];
 const selectedId=document.querySelector('.idol-pick.selected')?.dataset.idol;
 const id=validIds.includes(selectedId)?selectedId:'mirai';
 const signature=initialCostumeByIdol?.[id]||initialCostumeByIdol?.mirai||'starter-mirai';
 const costume=costumes?.find?.(item=>item?.id===signature)||costumes?.find?.(item=>item?.id==='starter-mirai')||{id:'starter-mirai',name:'淡恋チェリー',emoji:'🍒'};
 const firstIdol=(()=>{try{return localStorage.getItem(SAVE_KEY+'-first-idol')}catch(e){return null}})();
 const area=$('costumeChoices');if(!area)return;
 const saved=(()=>{try{const raw=localStorage.getItem(idolSaveKey(id));return raw?JSON.parse(raw):null}catch(e){return null}})();
 const owned=Array.isArray(saved?.closet)?saved.closet:[];
 const canReceive=!firstIdol||firstIdol===id;
 const descriptions={
  mirai:'オーディション開始時、ボーカルスキルカードの獲得点+5。さらにボーカルターン開始時、手札のボーカルスキルカードの獲得点+5（2回まで）。上昇は永続。',
  reika:'ビジュアルターンに「完璧主義」を1枚生成。基礎15pt、30%でさらに+5pt。使用数+1。',
  komugi:'毎ターン、ダンススキルカードの獲得点+2。累計+20まで。最終ターンはさらに+2。'
 };
 const status=owned.includes(signature)?'所持済み':(canReceive?'初回相棒選択で無料獲得':'初回選択アイドル限定');
 area.innerHTML='<div class="field-label">相棒アイドルの固有SSR</div><div class="starter-ssr-preview"><div class="starter-ssr-heading"><span>'+esc(costume.emoji||'✦')+'</span><div><strong>'+esc(costume.name||'固有SSR')+'</strong><small>SSR · '+status+'</small></div></div><p>'+descriptions[id]+'</p></div>';
}
function startStorySafely(){
 const setup=$('setupOverlay'),errorBox=$('setupError');
 try{
  const validIds=['mirai','reika','komugi'];
  const selectedId=document.querySelector('.idol-pick.selected')?.dataset.idol;
  const selectedIdol=validIds.includes(selectedId)?selectedIdolSafe(selectedId):'mirai';
  const name=($('playerName')?.value||'').trim().slice(0,12)||'ルミ';
  const signature=initialCostumeByIdol?.[selectedIdol]||initialCostumeByIdol?.mirai||'starter-mirai';
  let firstIdol=null,selectedSave=null;
  try{firstIdol=localStorage.getItem(SAVE_KEY+'-first-idol');}catch(e){}
  try{const raw=localStorage.getItem(idolSaveKey(selectedIdol));if(raw){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&parsed.stats&&typeof parsed.stats==='object')selectedSave=parsed;}}catch(e){}
  try{localStorage.setItem(SAVE_KEY+'-fairy-name',name);if(!firstIdol){firstIdol=selectedIdol;localStorage.setItem(SAVE_KEY+'-first-idol',firstIdol);}}catch(e){}
  if(selectedSave){state={...freshState(name,selectedIdol),...selectedSave};state.idol=selectedIdol;state.name=name;state.fairyName=name;}
  else{state=freshState(name,selectedIdol);state.tickets=1;state.logs=[];}
  state.idol=selectedIdol;state.name=name;state.fairyName=name;
  state.closet=Array.isArray(state.closet)?state.closet.filter(item=>costumes.some(c=>c.id===item)):['uniform'];
  if(!state.closet.includes('uniform'))state.closet.unshift('uniform');
  if(firstIdol===selectedIdol&&!state.closet.includes(signature))state.closet.push(signature);
  const equipped=costumes.find(c=>c.id===state.equipped);
  state.equipped=firstIdol===selectedIdol?signature:(state.closet.includes(state.equipped)&&(!equipped?.owner||equipped.owner===selectedIdol)?state.equipped:'uniform');
  state.prologueSeen=false;
  save();updateSoundButton();
  showPrologue();sfx('win');
  if($('storyScreen')&&!$('storyScreen').classList.contains('show')){$('storyScreen').classList.add('show');$('storyScreen').setAttribute('aria-hidden','false');}
  setup?.classList.remove('show');
 }catch(err){
  console.error('Étoile Academy start fallback:',err);
  try{
   const fallbackId='mirai',name=($('playerName')?.value||'').trim().slice(0,12)||'ルミ';
   state=freshState(name,fallbackId);state.tickets=1;state.logs=[];state.closet=['uniform',initialCostumeByIdol?.mirai||'starter-mirai'];state.equipped=initialCostumeByIdol?.mirai||'starter-mirai';state.prologueSeen=false;
   try{save()}catch(e){}
   showPrologue();
   if($('storyScreen')){$('storyScreen').classList.add('show');$('storyScreen').setAttribute('aria-hidden','false');}
   setup?.classList.remove('show');
  }catch(fallbackError){
   console.error('Étoile Academy fallback failed:',fallbackError);
   if(errorBox)errorBox.textContent='開始処理を復旧できませんでした。ページを再読み込みしてください。';
   setup?.classList.add('show');
  }
 }
}
function selectedIdolSafe(id){return ['mirai','reika','komugi'].includes(id)?id:'mirai';}
function bindSetupControls(){
 const root=$('setupOverlay');if(!root||root.dataset.setupControlsBound==='1')return;
 root.dataset.setupControlsBound='1';
 root.addEventListener('click',event=>{
  const idolButton=event.target.closest?.('.idol-pick');
  if(idolButton&&root.contains(idolButton)){
   root.querySelectorAll('.idol-pick').forEach(button=>button.classList.toggle('selected',button===idolButton));
   renderCostumeChoices();return;
  }
  const begin=event.target.closest?.('#beginGame');
  if(begin&&root.contains(begin)){event.preventDefault();startStorySafely();}
 });
}
const resetButton = $('resetGame');
if (resetButton) {
 resetButton.addEventListener('click',resetToSetup);
}
$('soundToggle')?.addEventListener('click',()=>{if(!state){state={sfx:localStorage.getItem(SOUND_KEY)!=='off'};}state.sfx=!state.sfx;localStorage.setItem(SOUND_KEY,state.sfx?'on':'off');updateSoundButton();if(state.sfx)sfx('tap');save();});
$('eventChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-event-choice]');if(b)chooseEvent(Number(b.dataset.eventChoice));});

window.EtoileGame = {
 isDeveloperMode:()=>!!developerMode,
 isProductionActive:()=>!!state?.productionActive,
 getFairyName:()=>state?.fairyName||state?.name||'妖精',
 getMoney:()=>Number(state?.money)||0,
 getLessonUpgradeData(){
  if(!state)return null;
  return {money:Number(state.money)||0,lessonLevels:{vocal:1,dance:1,charm:1,...(state.lessonLevels||{})},productionActive:!!state.productionActive};
 },
 upgradeLesson(key){
  if(!state||state.productionActive)return {ok:false,reason:'active'};
  if(!['vocal','dance','charm'].includes(key))return {ok:false,reason:'invalid'};
  state.lessonLevels=state.lessonLevels||{vocal:1,dance:1,charm:1};
  const level=state.lessonLevels[key]||1,cost=100*level;
  if(level>=10)return {ok:false,reason:'max'};
  if((Number(state.money)||0)<cost)return {ok:false,reason:'funds'};
  state.money-=cost;state.lessonLevels[key]=level+1;save();
  if($('screen-upgrade')?.classList.contains('active'))renderUpgrade();
  toast(statName(key)+'レッスン Lv.'+(level+1)+'！');
  return {ok:true,level:level+1,money:state.money};
 },
 addMoney(amount){
  const value=Math.floor(Number(amount));
  if(!state||!Number.isFinite(value)||value<=0)return false;
  state.money=(Number(state.money)||0)+value;
  save();
  if($('screen-upgrade')?.classList.contains('active'))renderUpgrade();
  if($('screen-home')?.classList.contains('active'))renderHome();
  return true;
 }
};
function boot(){
 try{
  bindDynamic();
  const eventOverlay=$('eventOverlay');if(eventOverlay){eventOverlay.classList.remove('show');eventOverlay.hidden=true;}
  const prepOverlay=$('productionPrepOverlay');if(prepOverlay)prepOverlay.classList.remove('show');
  state=loadState();
  if(state&&state.stats){
   if(typeof state.prologueSeen==='undefined')state.prologueSeen=true;
   if(!state.eventDays)state.eventDays=[];
   if(typeof state.productionActive!=='boolean')state.productionActive=false;
   save();
   updateDeveloperButton();updateSoundButton();syncProductionNavigation();
   if(state.ending){showFestivalEnding();}
   else{renderHome();renderPlan();renderStory();renderLive();renderCloset();showScreen('home');}
   $('setupOverlay')?.classList.remove('show');
   return;
  }
  updateDeveloperButton();updateSoundButton();syncProductionNavigation();
  prepareIntro();
 }catch(error){
  console.error('[Etoile Academy] boot failed:',error);
  if(state&&state.stats){
   try{$('setupOverlay')?.classList.remove('show');renderHome();showScreen('home');}
   catch(renderError){console.error('[Etoile Academy] fallback render failed:',renderError);}
  }else{$('setupOverlay')?.classList.add('show');}
 }
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot,{once:true});}else{boot();}
})();