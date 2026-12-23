// 判定は画面と試走で共用。位置は左端0、右端1。
(function(root) {
'use strict';
// 階ごとの場所、岩肌、出る魔物、魔物の数、体力。最後の1つは大物の名
const floors=[null,
 ['坑道','mine',['oonezumi','haiinu'],2,2],
 ['坑道の奥','mine',['haiinu','oogumo'],3,3],
 ['水の道','water',['mizutokage','oogumo'],3,3],
 ['水の道の奥','water',['mizutokage','iwainu'],3,4],
 ['古い街道','road',['oogumo','iwaguma'],3,4,'nushi','街道の大牙'],
 ['街道のはずれ','road',['iwaguma','haiinu'],3,5],
 ['地下の街','town',['haiinu','iwaguma'],3,5],
 ['大穴','shaft',['iwainu','oogumo'],3,6],
 ['暗い階','black',['iwainu','oonezumi'],3,6],
 ['10階の広間','dish',['saraookami'],1,18,'saraookami','広間の番犬']
];
const LAST=floors.length-1;
const MAKU=[2,4,7]; // 二匹目を倒したところで、しおりんの幕間がはさまる階
const names={oonezumi:'鉄くずかじり',haiinu:'灰吹き犬',mizutokage:'水あめトカゲ',oogumo:'糸電話グモ',nushi:'突進いのしし',iwaguma:'荷物持ちグマ',iwainu:'寝ぐせ岩',saraookami:'石羽オオカミ'};
const stage=s=>s.f-1;
const count=s=>floors[s.f][3];
const gate=s=>!!floors[s.f][5]&&s.n>=count(s)-1; // 大物。B5FとB10Fの最後
const power=s=>gate(s)?(s.f===LAST?18:9):floors[s.f][4];
function foe(s){
 const F=floors[s.f];
 if(gate(s))return [F[5],F[6]];
 const k=F[2][(s.n+s.f-1)%F[2].length];
 return [k,names[k]];
}
// 仲間。その階の話が終わると、いっしょに歩く
const team=s=>[['lilith',3],['kake',4],['tamaki',6],['el',7]].filter(([,f])=>s.f>f||s.f===f&&s.scene!=='story').map(([k])=>k);
// scene：story＝階に着いた話、walk＝歩く、fight＝戦い、rest＝夜、last＝大物のあとの話、end＝結果
const fresh=(hard=false,seed=Math.floor(Math.random()*1e8))=>({
 seed,hard,f:1,n:0,lv:1,hp:3,day:1,damage:0,combo:0,best:0,views:1,gold:0,miss:0,
 sharp:0,heart:1,swings:0,food:1,cover:1,slow:0,whiff:0,scene:'story',last:0,bonus:0
});
function valid(s){
 if(!s||!['story','maku','walk','fight','rest','last','end'].includes(s.scene)||typeof s.hard!=='boolean')return false;
 for(const [k,v] of Object.entries(fresh(false,0)))
  if(typeof v==='number'&&(!Number.isSafeInteger(s[k])||s[k]<0))return false;
 return s.f>=1&&s.f<=LAST&&s.n<=count(s)&&s.lv>=1&&s.day>=1&&s.hp<=3&&s.sharp<=1&&s.heart<=1&&s.food<=1&&s.cover<=1&&s.slow<=3&&
 (s.scene!=='fight'||s.n<count(s)&&s.damage<power(s))&&(s.scene==='rest')===(s.hp===0)&&
 (!['last','end'].includes(s.scene)||s.f===LAST);
}
// LV4・8で、その日の配信倍率と大物への打数が上がる。
const rank=s=>Number(s.lv>=4)+Number(s.lv>=8);
// 長く潜れた日には、さらに視聴倍率を伸ばせる。
const rate=s=>1+(rank(s)+Number(s.lv>=20)+Number(s.lv>=40)+Number(s.lv>=80))*.5;
const fields=[
 ['坑道',''],['水流','drift'],['膨らむ金','pulse'],['石の鎧','guard'],
 ['流れ星','pair sway'],['駅の停車','stop drift'],['逆さ市','market'],
 ['巻き戻し','reel pulse'],['潮の満ち引き','pair tide'],
 ['最後の坂','rush drift']
];
// 何打削ったかで構えが変わる。失敗で別の構えに逃げない。
const fights=[
 [['挟み撃ち','fang']],
 [['糸の罠','web drift']],
 [['突進','rush pulse']],
 [['石の盾','guard'],['無防備','star pulse']],
 [['星の雨','pair drift sway']],
 [['各駅停車','stop pulse'],['急行','rush drift']],
 [['弁当売り','market fang'],['大売り出し','star pair rush']],
 [['糸巻き','reel guard'],['ほつれ糸','reel drift']],
 [['三日月','tide pair sway'],['満月','pulse fang sway']],
 [['番犬の構え','fang rush'],['鎧の構え','guard drift'],['月の構え','tide pair'],['最後の咆哮','star reel pulse']]
];
function pattern(s){
 const i=stage(s),boss=gate(s),n=s.n+1;
 if(boss){
  const forms=fights[i];
  const step=i===9?Math.floor(s.damage*4/power(s)):Math.floor(s.damage/3)%forms.length;
  return forms[step];
 }
 if(i===3&&n%3===0)return ['鎧のすきま','star'];
 if(i===6)return n%2?['弁当売り','market fang']:['大売り出し','star pair'];
 if(i===7&&n%2===0)return ['繭の鎧','guard reel'];
 return fields[i];
}
function layout(s){
 const i=stage(s),boss=gate(s),hard=s.hard;
 let x=(s.seed+s.swings*87917+s.f*2749+s.n*911)|0;
 const rand=()=>{x=Math.imul(x,1664525)+1013904223|0;return (x>>>0)/4294967296};
 const fever=s.combo>0&&s.combo%5===0,help=s.whiff>=2;
 const [label,flags]=pattern(s);
 const flagsOn=fever||help?[]:flags.split(' ');
 const has=f=>flagsOn.includes(f);
 const guard=has('guard'),market=has('market')&&!s.food;
 const star=has('star')||(!help&&!fever&&!boss&&i!==0&&!guard&&!has('market')&&rand()<.22);
 const sharp=!!s.sharp;
 const speed=(.64+i*.043+(boss ? .09:0))*(hard?1.25:1)*(s.slow ? .48:1);
 const blue=(.36-.009*i-(boss ? .02:0))*(hard ? .83:1);
 const gold=(.17-.007*i-(boss ? .009:0)+(sharp ? .052:0))*(hard ? .8:1);
 const flip=s.swings>=2&&rand()<.5;
 const reverse=i>=2&&rand()<.5;
 const p={speed,reverse,flip,fever,help,guard,market,sharp,star,label,blue,gold,
  drift:has('drift'),pulse:has('pulse'),pair:has('pair'),fang:has('fang'),tide:has('tide'),
  path:['sway','stop','rush','web','reel'].find(has)||'',
  a:.245+rand()*.078,b:.682+rand()*.102,offset:rand()*Math.PI*2,
  heal:s.hp<3&&!!s.heart&&!help&&!fever&&s.f>=3};
 p.zones=zonesAt(p,0);
 return p;
}
// 位相は弁当の低速も含む。画面・判定・試走の3か所で同じ関数を使う。
function zonesAt(p,sec,still=false){
 if(p.fever||p.help)return [[0,1,p.fever?5:1]];
 const t=sec*p.speed, wave=still?0:Math.sin(t*4+p.offset);
 const gold=p.gold*(p.pulse?1+.43*wave:1);
 const Z=(x,w,k)=>[x-w/2,x+w/2,k];
 let z;
 if(p.pair){
  const gap=.334+(p.tide?wave*.043:0);
  const w=gold*.81*(p.tide?1+wave*.22:1);
  const dx=p.drift?wave*.057:0;
  z=[Z(.5-gap+dx,w,3),Z(.5,p.blue*.86,1),Z(.5+gap+dx,w,3)];
 }else if(p.fang){
  z=[Z(.16,p.blue*.61,1),Z(.5,gold,3),Z(.84,p.blue*.61,1)];
 }else{
  const x=p.b+(p.drift ? .102*wave:0);
  z=[Z(p.a,p.blue,1),Z(Math.max(x,p.a+(p.blue+gold)/2+.04),gold,3)];
 }
 return p.flip?z.map(([l,r,k])=>[1-r,1-l,k]):z;
}
// 白線の進み方。駅では中央で停車、糸は一度だけ引き戻す。
const paths={
 stop:[[.38,.5],[.62,.5],[1,1]],
 rush:[[.38,.29],[.62,.71],[1,1]],
 web:[[.22,.34],[.78,.66],[1,1]],
 reel:[[.43,.58],[.64,.34],[1,1]]
};
function cursor(p,sec,still=false){
 let d=1-Math.abs(1-(sec*p.speed%2));
 if(!still&&p.path){
  if(p.path==='sway')d=(1-Math.cos(Math.PI*d))/2;
  else{
   let a=0,b=0;
   for(const [u,v] of paths[p.path]){
    if(d<=u){d=b+(v-b)*(d-a)/(u-a);break}
    a=u;b=v;
   }
  }
 }
 return p.reverse?1-d:d;
}
function hit(p,x,sec=0,still=false){
 return zonesAt(p,sec,still).find(([l,r])=>x>=l&&x<=r)?.[2]||0;
}
function eat(s){
 if(s.scene!=='fight'||!s.food||s.slow||!team(s).includes('lilith'))return; // 弁当は、リリスに会ってから
 s.food=0;s.slow=3;
}
function strength(s,p,k){
 if(p.help)return 3;
 if(k===5)return 5+rank(s);
 if(p.guard&&k===3)return 1;
 const base=p.guard?3:k;
 return base+(k===3||p.guard?rank(s):Math.floor(rank(s)/2));
}
// 視聴者は成功のたびに加算。青で研いだ一撃と、★の好機は同じ倍率。
function reward(s,p,k){
 if(!k)return 0;
 const base=p.help?2:k===5?36:k===1?(p.guard?20:5):p.guard?7:(p.sharp||p.star?150:50);
 return Math.round(base*(12+3*stage(s))*rate(s)*(1+.04*Math.min(s.combo,5)));
}
// 魔物に会う。エルさんは、各階の最初の一匹に先に斬りかかる
function meet(s){
 s.scene='fight';s.damage=0;s.whiff=0;
 const first=s.n===0&&team(s).includes('el');
 if(first)s.damage=2;
 return first;
}
function swing(s,x,sec=0,still=false){
 const p=layout(s),k=hit(p,x,sec,still),boss=gate(s);
 const damage=strength(s,p,k),before=rate(s);
 s.swings++;s.last=k;s.bonus=reward(s,p,k);
 if(s.slow&&!p.fever&&!p.help)s.slow--;
 if(!k){
  const covered=!!s.cover&&team(s).includes('tamaki'); // 婦警さんは、1階に1回かばう
  if(covered)s.cover=0;else s.hp--;
  s.combo=0;s.whiff++;s.miss++;
  if(!s.hp)s.scene='rest';
  return {k,boss,covered};
 }
 const healed=k===1&&p.heal, refill=k===1&&p.market;
 if(healed){s.hp++;s.heart=0}
 if(refill)s.food=1;
 s.whiff=0;s.combo++;s.best=Math.max(s.best,s.combo);
 if(k===3){s.gold++;s.sharp=0}
 if(k===1&&!p.help)s.sharp=1;
 s.views+=s.bonus;
 s.lv+=k===1&&!p.help?2:1;
 s.damage+=damage;
 const down=s.damage>=power(s);
 if(down){
  s.damage=0;s.n++;s.whiff=0;s.scene='walk';
  if(s.f===LAST&&s.n>=count(s))s.scene='last';
  else if(MAKU.includes(s.f)&&s.n===2)s.scene='maku';
 }
 return {k,boss,damage,healed,refill,up:rate(s)>before,down};
}
function descend(s){ // 階段を下りる
 if(s.scene!=='walk'||s.n<count(s)||s.f>=LAST)return;
 s.f++;s.n=0;s.food=1;s.heart=1;s.cover=1;s.scene='story';
}
function next(s){
 if(s.scene==='rest'){
  s.day++;s.hp=3;s.lv=1;s.food=1;s.slow=0;s.sharp=0;s.scene='fight';
 }else if(s.scene==='story'||s.scene==='maku')s.scene='walk';
 else if(s.scene==='last')s.scene='end';
}
root.Run={LAST,floors,names,fresh,valid,stage,count,gate,power,foe,team,meet,descend,layout,zonesAt,cursor,hit,eat,swing,next,rank,rate,strength,reward};
})(globalThis);