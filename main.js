'use strict';
(() => {
const $=id=>document.getElementById(id), game=$('game'), R=Run;
const key='mannen10.v1', K=globalThis.Kai, calm=matchMedia('(prefers-reduced-motion: reduce)');
let store=null, record={}, s=null, saved=true;
try {
 store=window.localStorage;
 const raw=JSON.parse(store.getItem(key));
 if(R.valid(raw?.s))s=raw.s;
 for(const mode of ['normal','hard']){
  const r=raw?.record?.[mode];
  if(r&&['swings','views','day'].every(k=>Number.isSafeInteger(r[k])&&r[k]>0))record[mode]=r;
 }
}catch{saved=false}
const sound=Sound.create({store,key:key+'.sound'});
function save(){
 try{store.setItem(key,JSON.stringify({s,record}));saved=true}
 catch{saved=false}
}
const mode=()=>s.hard?'hard':'normal';
const num=n=>n.toLocaleString('ja-JP');
const floor=n=>'B'+String(n).padStart(2,'0')+'F';
const btn=(id,label,c='')=>'<button id="'+id+'" class="'+c+'">'+label+'</button>';
const corners='<div class="corner"></div><div class="corner end"></div>';
const soundLabel=()=>sound.on?'♪ 音あり':'♪ 音なし';
const top=(label,menu='')=>'<header>'+(menu||'<span class="name">'+label+'</span>')+(menu?'<span class="label">'+label+'</span>':'')+btn('sound',soundLabel())+'</header>';
const bottom=(help='決定')=>'<footer><span class="pc"><kbd>Enter</kbd> '+help+'　<kbd>M</kbd> 音</span><span class="mobile">◆ '+(s?.hard?'深夜配信':'万年LV1')+'</span><span>'+(saved?(s?'自動保存':'ひとり用'):'保存できません')+'</span></footer>';
let view='',page=0,plan,sec=0,needle=0,locked=false;
let lastTime=0,transition=null;
function show(name,content,music){
 view=name;game.innerHTML=content;
 window.scrollTo(0,0);
 sound.music(music);
}
function title(){
 const label=!s?'▶　はじめる':s.scene==='end'?'▶　配信の記録':'▶　つづき　'+floor(s.f);
 show('title',top('万年LV1のダンジョン配信者')+
 '<section class="frame cover"><img class="hero" alt="しおりん" src="shiori.webp">'+corners+
 '<div class="coverText"><div class="flag">DUNGEON LIVE</div>'+
 '<h1>万年<strong>LV1</strong><em>の</em><br>ダンジョン<span>配信者</span></h1>'+
 '<div class="tag">地下100階で消えたしおりんを、<br>僕が迎えに行く。</div></div>'+
 '<div class="choices">'+btn('start',label,'hot')+(s?btn('read','始まりの話'):'')+'</div></section>'+bottom(),'title');
}
// 話の一枚。bg＝後ろの絵（mazeは今いる迷宮、空はまっ暗）、who＝立ち絵（+で二人）、chalk＝壁のチョークの字
function picture(p){
 const who=p.who?p.who.split('+'):[],maze=p.bg==='maze';
 return '<section class="frame page'+(p.text.length===1?' one':'')+(p.tall?' tall':'')+(p.near?' near':'')+'" style="--bg:'+(p.bg&&!maze?'url('+p.bg+'.webp)':'none')+';--y:'+(p.y??40)+'%;--light:'+(who.length?.65:1)+'">'+
 (maze?'<canvas id="dungeon"'+(who.length?' class="dark"':'')+'></canvas>':'')+
 (p.chalk?'<div class="chalk">'+(p.chalk===' '?'':p.chalk.split('／').map(t=>'<span>'+t+'</span>').join(''))+'</div>':'')+
 who.map((k,i)=>'<img alt="" class="stand '+k+(R.names[k]?' beast':'')+(who.length>1?' two'+i:'')+'" src="'+k+'.webp">').join('')+corners+
 '<div class="lines"><div class="label">'+p.title+'</div>'+p.text.map(t=>'<p>'+t+'</p>').join('')+'</div></section>';
}
// 話。始まり（open）、階に着いたとき（1〜10）、途中の幕間（m2 m4 m7）、大物のあと（last）。中身は kai.js
let opening=false;
const pages=()=>opening?K.open:s.scene==='last'?K.last:s.scene==='maku'?K['m'+s.f]:K[s.f];
function kai(){
 const c=pages(),p=c[page],last=page===c.length-1,where=opening?'始まりの話':p.title.startsWith('幕間')?'幕間':floor(s.f);
 if(p.bg==='maze'){if(s)enter();else return}
 let m=page;while(m&&c[m].music===undefined)m--; // 曲は、書いてある所から次に書いてある所まで続く
 show('kai',top(where+'　'+(page+1)+' / '+c.length,btn('skip','とばす'))+picture(p)+
 '<div class="nav">'+(page||opening?btn('prev',page?'◀ 戻る':'題へ'):'')+btn('next',last?(opening&&s?'題へ':opening?'▶ 潜る':s.scene==='last'?'つづく':'▶ 進む'):'次へ　▶','hot')+'</div>',c[m].music??'omoide');
 if(p.bg==='maze')drawHall();
 if(p.sfx)sound.sfx(p.sfx);
}
function finishKai(){ // 話が終わったら
 if(opening){opening=false;if(s)title();else resume()}
 else if(s.scene==='last')complete();
 else{R.next(s);save();resume()}
}
function night(){
 const mate=R.team(s).includes('lilith'),words=[mate?'リリス「'+['今日はここで寝ましょう。唐揚げ、揚げたてです','おにぎりの中身、当ててみてください','刀も休ませてあげてくださいね'][(s.day-1)%3]+'」':'家に帰って、カップめんを食べた。ひとりで食べた。',
  'LV'+s.lv+' → LV1　'+(R.rank(s)?'視聴 ×'+R.rate(s)+' → ×1':mate?'体力と弁当を補充':'体力は元どおり'),
  (R.rank(s)?'金の一撃 '+(3+R.rank(s))+'打 → 3打。':'')+(s.sharp?'研ぎも消える。':''),floor(s.f)+' の同じ所から再開。削った分は残る。'].filter(Boolean);
 show('event',top('万年LV1のダンジョン配信者')+picture({title:'ひと休み　／　'+s.day+'日目の夜',bg:mate||!K.open.some(p=>p.bg==='cupmen')?'shokutaku':'cupmen',who:mate?'lilith':'',text:words})+
 '<div class="nav">'+btn('next','寝て、また潜る','hot')+'</div>','omoide');
}
function finish(){
 const best=record[mode()];
 show('end',top(s.hard?'深夜配信　／　B10F':'B10F　到達')+
 '<section class="finish frame"><img class="hero" alt="" src="shiori.webp">'+corners+
 '<div class="coverText"><div class="flag">B10F　/　B100F</div><h2>つづく</h2><div class="tag">しおりんまで、あと90階。</div>'+
 '<div class="result">'+[['ここまで',s.day+'日'],['刀を振った回数',s.swings+'回'],['金の一撃',s.gold+'回'],['最高連続',s.best+'回'],['見ている人',num(s.views)+'人']].map(([a,b])=>'<div class="row">'+a+'<b class="gold">'+b+'</b></div>').join('')+
 (best?'<small>自己記録　最少 '+best.swings+'振り ／ 最多 '+num(best.views)+'人</small>':'')+'</div></div>'+
 '<div class="choices">'+btn('again','▶ もう一度、B1Fから','hot')+btn('hard','深夜配信　／　高速・狭い的')+'</div></section>'+bottom(),'title');
}
function complete(){
 const old=record[mode()]||s;
 record[mode()]={swings:Math.min(s.swings,old.swings),views:Math.max(s.views,old.views),day:Math.min(s.day,old.day)};
 s.scene='end';save();finish();
}
function resume(){
 page=0;
 if(!s){s=R.fresh();save()}
 if(['story','maku','last'].includes(s.scene))kai();
 else if(s.scene==='walk')walk();
 else if(s.scene==='fight')battle();
 else if(s.scene==='end')finish();
 else night();
}
function info(){
 show('info',top('配信を一時停止')+'<section class="frame modal"><b class="gold">地下100階のしおりんを迎えに行く</b>'+
 '<p>迷宮は、勝手に進む。「走る」を押すと早い。階段に着くと、次の階へ下りる。</p>'+
 '<p>魔物に会ったら、白線が色に入ったときに斬る。何往復でも待てる。5連続で奥義。2連続で外すと刀が助ける。</p>'+
 '<p><b class="ice">青</b>は1打で、刀を研ぐ。次の金が広がり、<b class="gold">金の視聴者が3倍</b>。<b class="gold">金</b>は3打。★は研がずに3倍。鎧には青が強い。</p>'+
 '<p>青でLV＋2、金で＋1。LV4・8で、打数が増える。体力がなくなると夜になり、寝るとLV1。階と、削った分は残る。</p>'+
 '<p>弁当で3振り低速。青の♥は体力回復。どちらも、階を下りると補充。</p>'+
 btn('back','配信に戻る','hot')+btn('title','タイトルへ')+'</section>'+bottom(),'dive');
}
const faces={lilith:[205,34,436,832],kake:[50,0,215,399],tamaki:[70,0,205,347],el:[58,0,205,422],shiori:[142,0,195,506],murasama:[0,98,368,368]};
function face(k){
 const [x,y,d,w]=faces[k];
 return '<span class="face"><img alt="" src="'+k+'.webp" style="width:'+w*100/d+'%;left:'+-x*100/d+'%;top:'+-y*100/d+'%"></span>';
}
const MATE={lilith:'リリス',kake:'カケ',tamaki:'婦警さん',el:'エルさん'};
function talk(){
 const boss=R.gate(s);
 const sword=t=>['刀','murasama',t];
 if(joined){joined=false;return ['エルさん','el','お先に。はい、2打ぶん！']}
 if(plan.fever)return sword('五連だ！　俺の本気、見せてやるよ！');
 if(plan.help)return sword('俺に任せろ。今なら必ず当たるぞ。');
 if(covered){covered=false;return ['婦警さん','tamaki','いまのは、わたしが止めました。次はありません！']}
 if(plan.guard)return sword('鎧は青で砕け！　金だと1しか通らねえ。');
 if(plan.market)return ['リリス','lilith','青でお弁当のおかわりです！'];
 if(plan.star)return sword('★だ！　研がずに金で視聴者3倍！');
 if(boss&&s.damage===0)return sword(s.f===R.LAST?'でけえな。左右は青、真ん中は金だ！':'でかいのが来たぞ。左右の金を追え！');
 if(s.swings&&s.lv===1)return sword('まずは青でLVを2つ取り戻すぞ。');
 if(s.sharp&&s.swings<=3)return sword('刀を研いだ。次の金は広いぞ。視聴者も3倍だ！');
 if(plan.heal)return ['リリス','lilith','応援が届きました！　今なら青で体力も回復。'];
 if(s.slow)return ['リリス','lilith','ゆっくり、あと'+s.slow+'振り。金を狙えますよ。'];
 if(!s.swings)return sword('青は1打、金なら3打だ。どっちを狙う？');
 if(!s.last)return s.food&&s.f>=3?['リリス','lilith','弁当を食べると、線が遅くなりますよ。']:sword('焦るな。何度でも折り返すぞ。');
 if(s.hp===1)return sword('あと一度外すと夜だ。LV'+s.lv+'を守れ！');
 if(s.lv<4)return sword('青で研ぐと、次の金で視聴者3倍だ。');
 if(s.lv<8&&!s.sharp)return sword('LV8で、もっと強く斬れるぞ！');
 if(s.combo%5===4)return sword('あと一発で奥義だ。青でもいいぞ！');
 if(boss)return sword(s.sharp?'研ぎは十分だ。金に叩き込め！':'青で研いで金を広げるか、一気に行くか。');
 return s.last===3?sword('いい斬れ味だろ？　次も金いくか？'):sword('5回続けて当てろ。奥義を見せてやる。');
}
// 歩いている間のひとこと
const chat={
 lilith:['お弁当、三段にしました','暗いのは、ちょっと苦手です。悪魔ですけど','帰ったらカレーです','靴ひも、またほどけてますよ','いまの魔物、目が合いました'],
 murasama:['いまの、俺の手柄な','俺を杖にすんな','腹へったな。俺、腹ねえけど','LV1に握られる俺の身にもなれ','刃こぼれした。飯おごれ'],
 kake:['静かなの、好きです','すみません、くしゃみが出ます','この荷物、ほとんど紙です'],
 tamaki:['魔物さん、身分証を','わたしは迷っていません','廊下は走らない。……今日は特別です'],
 el:['もう一軒行こう','あの熊、知り合いに似てる','お酒は水。水もお酒']
};
let turn=0;
function murmur(){
 const who=['murasama',...R.team(s)],k=who[turn%who.length],a=chat[k];
 const t=a[Math.floor(turn/who.length)%a.length];turn++;
 return [{murasama:'刀',...MATE}[k],k,t];
}
function comments(){
 const a=['初見です','うしろに刀が浮いてる','応援してるぞ','弁当の中身なに？','この音、好き','刀の声でかい','夕飯食べながら見てる','しおりん待ってて','俺も素振り始めた','そこ滑るぞ','うちの犬も見てます'];
 const voice=['LV1で100階マジ？','まだ1日目？','水の音がする','足元、気をつけて','道が広くなった','ここ、どこまで続くの','え、街がある','下、見ないほうがいい','暗すぎて見えない','ここが10階か！'];
 return [a[(s.swings+s.n+s.f)%a.length],s.scene==='fight'&&plan.heal?'♥送ったよ！':voice[R.stage(s)],
 s.scene==='walk'?'いけいけ':!s.swings?'最初の視聴者ゲット':!s.last?'どんまい！':s.last===5?'うおおおおお！':s.last===3?'金きたああ！':s.combo+'連続うまい'];
}
function meter(){
 const total=R.power(s),left=total-s.damage;
 return '<div class="meter" style="--hp:'+total+'" aria-label="残り'+left+'">'+Array.from({length:total},(_,i)=>'<i class="'+(i>=left?'off':'')+'"></i>').join('')+'</div>';
}
function helpText(){
 if(plan.fever)return '五連奥義！　必ず当たるぞ';
 if(plan.help)return '刀の助太刀！　必ず当たるぞ';
 if(!R.gate(s)&&s.f===1)return '白い線を <span class="ice">青</span> か <span class="gold">金</span> で止めろ！';
 const cues={sway:'端で減速',stop:'中央で一時停止',rush:'中央で加速',web:'中央で減速',reel:'途中で逆走'};
 const cue=plan.guard?'青で突破':plan.tide?'金が満ち欠け':plan.pulse?'金が伸び縮み':plan.drift?'金が動く':
  plan.fang?'中央が金':plan.pair?'両端が金':'';
 const path=calm.matches?'':cues[plan.path];
 const tags=[calm.matches?'':cue,path].filter(Boolean);
 return '<span class="gold">'+plan.label+'</span>　'+(tags.join('・')||(plan.guard?'青で突破':'色で斬れ！'));
}
function zoneLabel(k,width){
 if(width<.086)return '';
 const extra=k===1&&plan.heal&&width>.18?' ♥':'';
 return '+'+shown(k)+extra;
}
const shown=k=>R.strength(s,plan,k);
function preview(){
 const unit='打';
 if(plan.fever||plan.help)return '<b class="gold">必ず成功　'+shown(plan.fever?5:1)+unit+'</b>';
 const perk=(plan.heal?'♥':'')+(plan.market?'弁当':!plan.sharp?'研ぐ':'');
 const payout=plan.guard?'鎧':plan.star?'★視聴×3':plan.sharp?'視聴×3':'';
 return '<b class="ice">青 '+shown(1)+unit+' '+perk+'</b><b class="gold">金 '+shown(3)+unit+' '+payout+'</b><span>'+(payout?'':'外すと ')+'<span class="rose">♥−1</span></span>';
}
const sayBox=([speaker,icon,msg])=>face(icon)+'<div><b class="gold">'+speaker+'</b>　'+msg+'</div>';
const mates=()=>R.team(s).map(k=>'<i class="'+(k==='tamaki'&&!s.cover?'spent':'')+'" title="'+MATE[k]+'">'+face(k)+'</i>').join('');
// 歩くときと戦うときで、同じ画面を使う。変わるのは魔物と、下の操作欄だけ
function field({cls='',foe='',label='',talk,control,foot,music}){
 const title=s.hard?'深夜配信':'ダンジョン配信',rank=R.rank(s),fever=s.scene==='fight'&&plan.fever;
 show('play',top(title,btn('menu','☰ 休憩'))+'<div class="play">'+
 '<section id="stage" class="stage frame '+cls+'"><canvas id="dungeon"></canvas><div class="shade"></div>'+foe+'<div class="linescan"></div>'+
 '<div class="observer"><span class="live">● LIVE</span><span id="count">'+num(s.views)+'人</span></div>'+
 '<div class="party">'+mates()+'</div>'+
 '<div class="corner2"><span class="place">'+R.floors[s.f][0]+'</span>'+(s.scene==='fight'?'<canvas id="map" class="mini"></canvas>':'')+'</div>'+label+'<div class="veil"></div></section>'+
 '<aside class="side"><section class="frame stats">'+
 '<div class="row"><span class="depth">'+floor(s.f)+'</span><small class="pc">'+s.day+'日目</small></div>'+
 '<div class="progress"><div style="width:'+s.f+'%"></div></div>'+
 '<div class="goal">'+face('shiori')+'<div><span class="rose">B100F</span><br>しおりん<span class="pc">を迎えに</span></div></div>'+
 '<div class="row level"><b>LV'+s.lv+'</b><small class="'+(rank?'gold':'muted')+'">視聴×'+R.rate(s)+'</small><span class="heart">'+'♥'.repeat(s.hp)+'<span>'+'♡'.repeat(3-s.hp)+'</span></span></div>'+
 '<div class="row chain"><span class="gold">'+s.combo+' 連続 </span><div class="streak">'+[0,1,2,3,4].map(n=>'<i class="'+(fever||n<s.combo%5?'lit':'')+'"></i>').join('')+'</div><small>'+(fever?'奥義発動！':'あと'+(5-s.combo%5)+'回で奥義')+'</small><span class="mobile">'+s.day+'日目</span></div></section>'+
 '<section class="frame chat"><span class="label">◆ 配信コメント</span><div class="feed">'+comments().map(t=>'<div>'+t+'</div>').join('')+'</div>'+
 '<div class="say" id="say">'+sayBox(talk)+'</div></section></aside>'+
 '<section class="frame control">'+control+'</section></div>'+
 '<footer>'+foot+'<span>'+(!saved?'保存できません':s.swings+'振り　金 '+s.gold+'回')+'</span></footer>',music);
}
const tune=()=>s.scene==='fight'&&R.gate(s)?'battle':s.f===8||s.f===9?'rescue':'dive';
let joined=false,covered=false;
function battle(keep=false,entering=false){
 enter();pos=spots[s.n]+.5;
 const nextPlan=R.layout(s);
 // 弁当を使った瞬間の位置と向きを保つ。
 sec=keep?sec*plan.speed/nextPlan.speed:0;
 plan=nextPlan;
 const boss=R.gate(s),[pic,name]=R.foe(s);
 const zone=plan.zones.map(([l,r,k])=>'<div class="zone z'+k+'">'+zoneLabel(k,r-l)+'</div>').join('');
 field({
  cls:(boss?'boss ':'')+(plan.guard?'guard':plan.star?'lucky':'')+(entering?' entering':''),
  foe:'<img class="monster" src="'+pic+'.webp" alt="'+name+'">',
  label:'<div class="foe"><span>'+(boss?'<b class="rose">大物</b>　':'')+name+'　残'+(R.power(s)-s.damage)+'</span>'+meter()+'</div>',
  talk:talk(),
  control:'<div class="hint">'+helpText()+'</div>'+
  '<div class="track '+(calm.matches?'':plan.path)+' '+(plan.guard?'armored':plan.star||plan.sharp?'keen':'')+'">'+zone+'<div id="needle"></div></div>'+
  '<div class="legend">'+preview()+'</div>'+
  '<div class="actions">'+btn('cut',plan.fever?'奥義！':'斬る','hot')+(s.f<3?'':btn('food',s.slow?'低速中<small>残り '+s.slow+'振り</small>':s.food?'弁当 ×1<small>3振り低速</small>':'弁当 ×0<small>次の階で補充</small>'))+'</div>',
  foot:'<span class="pc"><kbd>Space</kbd> 斬る　<kbd>B</kbd> 弁当　<kbd>Esc</kbd> 休憩</span><span class="mobile">'+comments()[2]+'</span>',
  music:tune()
 });
 if($('food'))$('food').disabled=!s.food||!!s.slow||plan.help||plan.fever;
 transition=null;
 // 出会いがしらは、走るボタンの連打で斬ってしまわないよう少し待つ
 locked=entering;if(entering)transition={at:performance.now(),duration:650,enter:true};
 drawHall();drawMap();drawNeedle();lastTime=performance.now();
}
// ── 歩く
let wallCam=null,lv=null,P=null,spots=[],pos=1.4,made='',run=0,holding=false,drawn=0,sayAt=0,leaving=0;
const dungeon=Dungeon.create((width,height)=>Object.assign(document.createElement('canvas'),{width,height}));
function enter(){ // その階の迷路を用意する。同じ種なら、いつも同じ道
 const id=s.seed+':'+s.f;if(id===made)return;made=id;
 const theme=R.floors[s.f][1];
 // 道が短すぎる迷路や、曲がり角のない迷路は使わず、次の種にする
 let p,g,before;
 for(let k=0;;k++){
  lv=Maze.build(s.seed+s.f*97+k*7001,6,5,2,Dungeon.THEMES[theme].look);
  p=lv.path(lv.start,lv.goal);g=p.at(-1);before=p.at(-2);
  if(k>30||p.length>=12&&lv.g[g*2-before]&&p.some((c,i)=>i>1&&i<p.length-3&&p[i+1]-c!==c-p[i-1]&&lv.g[c*2-p[i-1]]))break;
 }
 // 突き当たりの壁を、下り階段の口にする
 const d=[1,-1,lv.w,-lv.w].indexOf(g-before);
 lv.face[g*4+d]=s.f===R.LAST?8:7; // 10階だけは、小指の絵
 wallCam=s.f===R.LAST?[g,g-before]:null;
 P=[p[0]*2-p[1],...p,g*2-before];
 if(K.mark.includes(s.f)){ // 小指の絵を、最初のほうの曲がり角の正面に
  for(let i=1;i<P.length-2;i++){const v=P[i]-P[i-1];if(P[i+1]-P[i]!==v&&lv.g[P[i]+v]){lv.face[P[i]*4+[1,-1,lv.w,-lv.w].indexOf(v)]=8;wallCam=[P[i],v];if(i>2)break}}
 }
 dungeon.load(lv,theme,floor(s.f));
 const n=R.count(s),end=P.length-3;
 spots=[];
 for(let k=0;k<n;k++){ // 前がまっすぐ見える所で会う
  const want=2+(end-2)*(k+1)/n,lo=(spots.at(-1)??1)+1;let best=lo,far=1e9;
  for(let i=lo;i<=end-(n-1-k);i++){
   const e=Math.abs(i-want)+(P[i+1]-P[i]===P[i]-P[i-1]?0:2.5);
   if(e<far){far=e;best=i}
  }
  spots.push(best);
 }
 pos=s.n?spots[s.n-1]+.5:1.4;
}
function walk(){
 enter();
 const first=!s.n&&pos<1.5,left=R.count(s)-s.n;
 field({
  label:first?'<div class="arrive"><b>'+floor(s.f)+'</b>'+R.floors[s.f][0]+'</div>':'',
  talk:murmur(),
  control:'<div class="hint">'+(left?'奥へ進んでいる':'<span class="gold">階段が近い</span>')+'</div>'+
  '<div class="mapbox"><canvas id="map"></canvas><div><b class="gold">'+R.floors[s.f][0]+'</b><span>魔物　あと'+left+'</span><span>'+(R.team(s).includes('kake')?'▼ 階段':'▼ 階段は、まだ見えない')+'</span></div></div>'+
  '<div class="actions">'+btn('run','走る','hot')+'</div>',
  foot:'<span class="pc"><kbd>Space</kbd> 走る　<kbd>Esc</kbd> 休憩</span><span class="mobile">'+comments()[0]+'</span>',
  music:tune()
 });
 locked=false;transition=null;run=0;holding=false;leaving=0;sayAt=0;
 drawHall();drawMap();lastTime=performance.now();
}
function stroll(dt,now){
 if(leaving){
  if(now-leaving<850)return;
  leaving=0;R.descend(s);save();resume();return;
 }
 run=Math.max(0,run-dt);
 const v=holding||run>0?3.4:1.5,was=Math.floor(pos),at=s.n<spots.length?spots[s.n]+.5:P.length-1.75;
 pos=Math.min(at,pos+v*dt);
 if(Math.floor(pos)!==was)sound.sfx('step',{vol:.7});
 if((sayAt+=dt)>5.5){sayAt=0;$('say').innerHTML=sayBox(murmur())}
 if(now-drawn>48){drawn=now;drawHall();drawMap()}
 if(pos<at)return;
 drawHall();
 if(s.n<spots.length){
  joined=R.meet(s);save();
  sound.sfx(R.gate(s)?'big':'foe',{vol:R.gate(s)?1:.6});
  battle(false,true);
 }else{
  leaving=now;holding=false;$('stage').classList.add('leaving');sound.sfx('stairs');
 }
}
function drawHall(){
 const cv=$('dungeon');if(!cv||!P)return;
 const w=320,h=Math.max(130,Math.round(w*(cv.clientHeight||200)/(cv.clientWidth||320)));
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 let cam=Maze.at(P,pos,lv.w);
 if(view==='kai'&&wallCam&&pages()[page].chalk){ // 字を読む場面は、壁の絵の正面に立つ
  const [c,v]=wallCam,a=[1,-1,lv.w,-lv.w].indexOf(v),x=[1,-1,0,0][a],y=[0,0,1,-1][a],b=.8*Dungeon.THEMES[R.floors[s.f][1]].high-.5;
  cam={x:c%lv.w+.5-x*b,y:Math.floor(c/lv.w)+.5-y*b,a:Math.atan2(y,x)};
 }
 cam.bob=calm.matches||s.scene!=='walk'?0:.03*Math.abs(Math.sin(pos*Math.PI));
 cv.getContext('2d').drawImage(dungeon.render(cam,w,h,.7,.49,.95),0,0);
}
// 歩いた所だけ描き足していく地図。カケがいると、行っていない道と階段も薄く出る
function drawMap(){
 const cv=$('map');if(!cv||!P)return;
 const mini=cv.className==='mini',z=mini?5:10,W=lv.w,H=lv.h;
 if(cv.width!==W*z){cv.width=W*z;cv.height=H*z}
 const x=cv.getContext('2d'),seen=new Set(),near=new Set(),i=Math.floor(pos),all=R.team(s).includes('kake');
 for(let k=1;k<=i&&k<P.length-1;k++){
  seen.add(P[k]);for(const n of lv.exits(P[k]))near.add(n);
 }
 x.fillStyle='#07070d';x.fillRect(0,0,W*z,H*z);
 for(let c=0;c<W*H;c++){
  if(lv.g[c])continue;
  x.fillStyle=seen.has(c)?'#7fb8c4':near.has(c)?'#3d5968':all?'#22303c':'#07070d';
  x.fillRect(c%W*z,Math.floor(c/W)*z,z,z);
 }
 const mark=(c,col)=>{const X=c%W*z,Y=Math.floor(c/W)*z;x.fillStyle=col;for(let r=0;r<z/2;r++)x.fillRect(X+r,Y+Math.round(z*.2)+r,z-r*2,1)};
 if(all||seen.has(lv.goal)||near.has(lv.goal))mark(lv.goal,'#ffcf63');
 // 自分の向きを、三角で
 const me=Maze.at(P,pos,W),X=me.x*z,Y=me.y*z,q=z*(mini?.75:.62);
 x.fillStyle='#ff697d';x.beginPath();
 for(const [a,r] of [[0,1],[2.5,.95],[-2.5,.95]])x.lineTo(X+Math.cos(me.a+a)*q*r,Y+Math.sin(me.a+a)*q*r);
 x.closePath();x.fill();
}
let targets;
function drawNeedle(){
 const still=calm.matches;
 needle=R.cursor(plan,sec,still);
 targets=R.zonesAt(plan,sec,still);
 const nodes=document.getElementsByClassName('zone');
 targets.forEach(([l,r,k],i)=>{
  const el=nodes[i],w=r-l;
  el.style.left=l*100+'%';el.style.width=w*100+'%';
  const text=zoneLabel(k,w);
  if(el.textContent!==text)el.textContent=text;
 });
 $('needle').style.left=needle*100+'%';
}
function cut(){
 if(locked||view!=='play')return;
 locked=true;
 const out=R.swing(s,needle,sec,calm.matches),{k,down,boss}=out;
 covered=!!out.covered;
 save();
 sound.sfx(k?'cut':'wall');
 if(k>=3)sound.sfx(k===5?'join':'up',{vol:.75});
 const el=$('stage');
 const distance=([l,r])=>Math.max(l-needle,needle-r,0);
 const near=targets.slice().sort((a,b)=>distance(a)-distance(b))[0];
 const side=needle<near[0]?'左':'右';
 document.querySelector('.hint').innerHTML=k?'<span class="'+(k===1?'ice':'gold')+'">'+(k===5?'奥義':plan.help?'助太刀':k===3?'金':'青')+' 成功！　'+out.damage+'打'+(out.healed?'　♥回復':out.refill?'　弁当＋1':k===1&&!plan.help?'　研ぎ完了':'')+'</span>':'<span class="rose">'+(near[2]===3?'金':'青')+'の'+side+'に外れた</span>';
 document.querySelector('.heart').innerHTML='♥'.repeat(s.hp)+'<span>'+'♡'.repeat(3-s.hp)+'</span>';
 el.classList.add(down?'gone':'hit');if(down)sound.sfx('down',{vol:boss?1:.6});
 const text=!k?'空振り':plan.help?'助太刀！':k===5?'五連奥義':plan.guard?(k===1?'鎧割り！':'硬い！'):k===3?(plan.star||plan.sharp?'会心 ×3！':'会心！'):out.healed?'応援 ♥＋1':'一閃！';
 if(k){
  const blocks=document.querySelectorAll('.meter i:not(.off)');
  for(let j=0;j<Math.min(out.damage,blocks.length);j++)blocks[blocks.length-1-j].classList.add('off');
  const name=document.querySelector('.foe span');
  name.innerHTML=name.innerHTML.replace(/残\d+$/,'残'+Math.max(0,blocks.length-out.damage));
 }
 const sub=!k?(out.covered?'婦警さんが、かばった':'体力 −1'):down?(boss?'大物突破！':'倒した！'):'残り '+(R.power(s)-s.damage)+' 打';
 el.insertAdjacentHTML('beforeend',(k?'<div class="slash"></div>':'')+(k===5?'<div class="slash second"></div><div class="slash third"></div>':'')+'<div class="feedback '+(!k?'rose':k===1?'ice':'gold')+'">'+text+'<b>'+sub+'</b>'+(out.up?'<b class="gold">LV'+s.lv+'　視聴×'+R.rate(s)+(s.lv<=9?'　金に＋1打':'')+'</b>':'')+'</div>');
 $('count').textContent=num(s.views)+'人';
 $('cut').textContent=k?'＋'+num(s.bonus)+'人':'外れ';
 if($('food'))$('food').disabled=true;
 transition={at:performance.now(),duration:k===5?970:k===3?850:740};
}
function frame(now){
 const dt=Math.min(.05,Math.max(0,now-lastTime)/1000);
 if(view==='play'&&!document.hidden){
  if(transition){
   if((now-transition.at)/transition.duration>=1){
    const enter=transition.enter;transition=null;locked=false;
    if(!enter)resume();
   }
  }else if(s.scene==='walk')stroll(dt,now);
  if(view==='play'&&s.scene==='fight'&&(!locked||transition?.enter)){sec+=dt;drawNeedle()}
 }
 lastTime=now;requestAnimationFrame(frame);
}
function action(id){
 sound.wake();
 if(id==='sound'){sound.toggle();$('sound').textContent=soundLabel();return}
 if(locked)return;
 if(id==='cut'){cut();return}
 if(id==='run'){run=.7;return}
 sound.sfx('tap',{vol:.65});
 switch(id){
  case 'start':if(s)resume();else{page=0;opening=true;kai()}break;
  case 'read':page=0;opening=true;kai();break;
  case 'prev':if(page){page--;kai()}else{opening=false;title()}break;
  case 'skip':finishKai();break;
  case 'next':
   if(view==='kai'){if(++page<pages().length)kai();else finishKai()}
   else{R.next(s);save();resume()}
   break;
  case 'food':R.eat(s);save();battle(true);sound.sfx('met');break;
  case 'menu':info();break;
  case 'title':title();break;
  case 'back':if(s.scene==='fight')battle(true);else walk();break;
  case 'again':case 'hard':s=R.fresh(id==='hard');save();resume();break;
 }
 sound.sync();
}
game.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary)return;
 if(e.target.id==='cut'){e.preventDefault();action('cut')}
 if(e.target.id==='run'){action('run');holding=true}
});
for(const k of ['pointerup','pointercancel','blur'])addEventListener(k,()=>{holding=false});
game.addEventListener('contextmenu',e=>{if(e.target.id==='run')e.preventDefault()});
game.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(button){if(!['cut','run'].includes(button.id)||e.detail===0)action(button.id)}
 else if(e.target.closest('.page'))action('next');
});
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 const k=e.key.toLowerCase();
 const ids={escape:$('menu')?'menu':$('back')?'back':$('prev')?'prev':'',m:'sound',b:'food',arrowleft:'prev',arrowright:'next'};
 let id=ids[k];
 if(k==='enter'||k===' '){
  if(e.target.tagName==='BUTTON'&&!(view==='play'&&k===' ')){
   if(e.repeat)e.preventDefault();return;
  }
  id=game.querySelector('.hot')?.id;
 }
 if(id&&$(id)){
  e.preventDefault();
  if(!e.repeat&&!$(id).disabled)action(id);
 }
});
addEventListener('resize',()=>{if($('dungeon'))drawHall()});
title();requestAnimationFrame(frame);
})();