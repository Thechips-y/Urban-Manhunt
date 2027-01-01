// Urban Manhunt : serveur sans dépendance (node server.js)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const G=new Map(),now=()=>Date.now(),R=Math.random,pick=a=>a[R()*a.length|0],uid=()=>crypto.randomBytes(12).toString('hex');
const dist=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*Math.cos(a[0]*Math.PI/180));
const dedans=(p,z)=>z.reduce((d,a,i)=>{const b=z[(i+z.length-1)%z.length];return (a[0]>p[0])!=(b[0]>p[0])&&p[1]<(b[1]-a[1])*(p[0]-a[0])/(b[0]-a[0])+a[1]?!d:d},false);
function hasard(z){const la=z.map(p=>p[0]),lo=z.map(p=>p[1]),m=v=>Math.min(...v)+R()*(Math.max(...v)-Math.min(...v));for(let i=0;i<300;i++){const p=[m(la),m(lo)];if(dedans(p,z))return p}return z[0]}
const borne=(v,d,a,b)=>Math.min(b,Math.max(a,Number.isFinite(+v)?+v:d));
const JOKERS=['decale','retard','radar'],EVENTS=['melange','flash','double'];
const actifs=g=>[...g.p.values()].filter(p=>!p.left);
const info=(g,text)=>g.msgs.push({id:++g.mid,canal:'info',nom:'Info',text});
const joueur=nom=>({id:uid().slice(0,8),token:uid(),nom:String(nom||'Joueur').slice(0,16),role:'joueur',pos:null,seen:null,path:[],score:0,pts:0,d:0,jokers:[],cd:{},dec:[R()*7,R()],spy:0,vie:0});
function fin(g,motif){if(g.status==='end')return;g.status='end';g.motif=motif;g.finAt=now()}
function reveler(g,role){for(const p of actifs(g)){if(p.role!==role||p.caught||!p.pos)continue;
 if(p.fantome>now())continue;
 if(p.retard){p.retard=false;continue}
 let s=p.pos;if(p.decale){p.decale=false;const a=R()*7;s=[s[0]+200*Math.cos(a)/111320,s[1]+200*Math.sin(a)/(111320*Math.cos(s[0]*Math.PI/180))]}p.seen=s}}
function tick(g){
 if(g.status!=='run')return;const t=now(),dt=(t-g.last)/1000;g.last=t;
 const chasse=g.start+g.cfg.avance*1000,joueurs=actifs(g).filter(p=>p.role==='joueur');
 if(t>=chasse+g.cfg.duree*60000)return fin(g,'Temps écoulé : les survivants gagnent');
 if(!joueurs.some(p=>!p.caught))return fin(g,'Tous les joueurs sont attrapés : les chasseurs gagnent');
 if(g.cfg.mode==='pacman'&&t>=g.swap)inverser(g);
 if((g.cfg.equipes===1)&&new Set(joueurs.filter(p=>!p.caught).map(p=>p.eq)).size<2)return fin(g,g.cfg.mode==='poules'?'Victoire des '+ANIMAUX[joueurs.find(p=>!p.caught)?.eq-1]:'Victoire de l’équipe '+joueurs.find(p=>!p.caught)?.eq);
 if(g.disp){if(t<g.disp)return;g.disp=0;tirer(g);info(g,'Les chasseurs ont été désignés en secret');return}
 if(br(g)&&!g.pz&&t>=g.nPred&&t>=chasse){g.pz=rue(g);info(g,'Événement : la zone chasseur est apparue')}
 if(t>=g.nEv&&t>=chasse)surprise(g,t);
 g.zones=g.zones.filter(z=>z.fin>t);
 if(t>=g.nZone){g.nZone=t+75000;g.zones.push({nom:pick(ZONES.filter(n=>!g.zones.some(z=>z.nom===n))),p:rue(g),r:Math.round(20+R()*40),c:pick(COUL.filter(c=>!g.zones.some(z=>z.c===c))),fin:t+(60+R()*60)*1000});info(g,'Une zone à points vient d’apparaître')}
 if(t>=g.nDrop){g.nDrop=t+g.cfg.drop*1000;if(g.drops.length<3){g.drops.push({id:uid(),p:rue(g)});info(g,'Un drop est tombé sur la carte')}}
 const sprint=g.cfg.duree>3&&chasse+g.cfg.duree*60000-t<=180000,k=sprint?500:1000;
 if(sprint&&!g.sprint){g.sprint=true;g.nJ=Math.min(g.nJ,t+g.cfg.revJ*k);g.nC=Math.min(g.nC,t+g.cfg.revC*k);info(g,'Sprint final : les révélations vont deux fois plus vite')}
 if(t>=chasse){
  if(t>=g.nJ){g.nJ=t+g.cfg.revJ*k;reveler(g,'joueur')}
  if(t>=g.nC){g.nC=t+g.cfg.revC*k;reveler(g,'chasseur')}}
 for(const p of actifs(g)){if(p.caught||!p.pos)continue;
  const out=p.role==='joueur'&&!dedans(p.pos,g.zone)&&!g.zones.some(z=>dist(z.p,p.pos)<=z.r);
  if(!out)p.dehors=null;else{if(!p.dehors){p.dehors=t;info(g,p.nom+' est sorti de la zone')}if(t-p.dehors>g.cfg.sortie*1000){p.caught=true;p.dehors=null;info(g,p.nom+' est éliminé : resté hors de la zone')}}
  p.out=out;special(g,p,t,dt);
  if(!p.c||t-p.ct>(g.start+g.cfg.avance*1000+g.cfg.duree*54000<t?3000:20000)){p.c=p.pos;p.ct=t}
  if(p.role==='joueur'){p.vie+=dt;quete(g,p,t,dt);if(!out&&g.zones.some(z=>dist(z.p,p.pos)<=z.r))p.pts+=dt*(g.double>t?2:1)}
  if(!p.path.length||t-p.path.at(-1)[2]>=3000)p.path.push([...p.pos,t])}
}
setInterval(()=>{for(const[c,g]of G){tick(g);if(now()-g.cree>432e5)G.delete(c)}},1000);
const score=p=>Math.round(p.pts+p.vie/10+p.score);
function vue(g,me,after){
 const t=now(),chasse=g.start+g.cfg.avance*1000,attente=g.status==='run'&&t<chasse,s=x=>Math.max(0,Math.ceil((x-t)/1000));
 const players=actifs(g).map(p=>{
  const live=g.status!=='run'||p===me||ami(g,p,me)||p.out||me.caught||p.expose>t||(me.spy>t);
  const cache=(attente&&me.role==='chasseur'&&p.role!==me.role)||p.caught&&g.status==='run';
  return{fx:p.fx,ti:p.ti,ban:p.ban,skin:p.skin,eq:p.eq,id:p.id,nom:p.nom+(g.cfg.equipes&&p.eq>0?' · '+(g.cfg.mode==='poules'?ANIMAUX[p.eq-1]:'É'+p.eq):''),role:(g.cfg.equipes===1)&&!ami(g,p,me)?'chasseur':p.role,out:!!p.out,caught:!!p.caught,live,pos:cache||g.brouille>t&&me.role==='chasseur'&&p.role==='joueur'?null:live?p.pos:p.seen}});
 if(g.cfg.mode==='imposteur'&&g.status==='run'&&me.role==='joueur'&&!me.caught)players.forEach((x,i)=>{if(x.id!==me.id){const p=actifs(g)[i];Object.assign(x,{role:'inconnu',live:false,pos:p.out?p.pos:p.seen})}});
 const total=g.cfg.duree*60000,f=Math.max(0,((chasse+total-t)/total-.1)/.9),grand=Math.max(...g.zone.map(a=>Math.max(...g.zone.map(b=>dist(a,b))))),rayon=Math.round(20+Math.max(0,grand*.3-20)*Math.min(1,f));
 const cercles=g.status==='run'&&!attente&&(me.role==='chasseur'||(g.cfg.equipes===1)&&(g.cfg.mode==='poules'||me.pred>t))&&!(g.brouille>t)?actifs(g).map((p,i)=>({p,i})).filter(x=>x.p.role==='joueur'&&!x.p.caught&&(!(g.cfg.equipes===1)||(g.cfg.mode==='poules'?x.p.eq===(me.eq+1)%3+1:x.p.eq!==me.eq))&&x.p.c).map(({p,i})=>{const d=(rayon-20)*.8*p.dec[1];return{nom:p.nom,r:rayon,c:COUL[i%COUL.length],p:[p.c[0]+d*Math.cos(p.dec[0])/111320,p.c[1]+d*Math.sin(p.dec[0])/(111320*Math.cos(p.c[0]*Math.PI/180))]}}):[];
 const danger=g.cfg.mode!=='imposteur'&&g.status==='run'&&!attente&&me.role==='joueur'&&!me.caught&&!!me.pos&&actifs(g).some(p=>((g.cfg.equipes===1)?(g.cfg.mode==='poules'?p.eq===me.eq%3+1:!ami(g,p,me))&&!p.caught:p.role==='chasseur')&&p.pos&&dist(p.pos,me.pos)<=100);
 if(g.disp)players.forEach(x=>{if(x.id!==me.id)x.pos=null});
 const v={dispersion:g.disp?s(g.disp):0,pz:g.status==='run'?g.pz:null,pred:s(me.pred||0),cercles,tirage:g.tirage||0,pac:g.status==='run'?g.pac:null,pieges:(g.pieges||[]).filter(x=>x.id===me.id),
  pouvoirs:g.cfg.mode==='pouvoirs'&&g.status==='run'?Object.keys(POUV).filter(k=>((g.cfg.equipes===1)?k!=='brouillage':['*',me.role].includes(POUV[k][1]))&&(!g.cfg.unique||me.unique===k)).map(k=>({k,cd:s(me.cd[k]||0)})):[],danger,sonar:s(me.sonar||0),status:g.status,code:g.code,cfg:g.cfg,zone:g.zone,host:g.host===me.id,players,
  me:{sortie:me.dehors&&!me.caught&&me.role==='joueur'?s(me.dehors+g.cfg.sortie*1000):null,hs:me.hs?s(me.hs):null,eq:me.eq,id:me.id,role:me.role,jokers:me.jokers,caught:!!me.caught,vote:!!me.vote,score:score(me),annonce:me.annonce||0,bilan:me.bilan,quete:me.quete&&!me.caught&&me.role==='joueur'?{titre:me.quete.titre,reste:s(me.quete.fin),cible:me.quete.cibles?.[0],gain:me.quete.gain}:null},
  votes:[actifs(g).filter(p=>p.vote).length,Math.floor(actifs(g).length/2)+1],
  drops:g.drops,zones:g.zones.map(z=>({nom:z.nom,p:z.p,r:z.r,c:z.c,reste:s(z.fin)})),
  avance:attente?s(chasse):0,reste:s(chasse+g.cfg.duree*60000),revJ:s(g.nJ),revC:s(g.nC),
  msgs:g.msgs.filter(m=>m.id>after&&['info','commun',me.caught?'spectateur':(g.cfg.equipes===1)?'eq'+me.eq:me.role].includes(m.canal))};
 if(g.status==='end')v.end={motif:g.motif,debut:g.start,total:Math.round((g.finAt-g.start)/1000),rang:[...g.p.values()].map(p=>({id:p.id,nom:p.nom,eq:p.eq,role:p.ex?'joueur':p.role,score:score(p),zone:Math.round(p.pts),vie:Math.round(p.vie),d:Math.round(p.d),path:p.path})).sort((a,b)=>b.score-a.score)};
 return v}
const COUL=['#00e5ff','#39ff14','#ff2fd0','#1e6bff','#ff8c00','#00ffa3'];
const valide=z=>{if(!Array.isArray(z)||z.length<3||z.length>40||!z.every(p=>Array.isArray(p)&&p.every(Number.isFinite)))throw'Place au moins 3 balises';return z};
const reglage=(c={})=>({duree:borne(c.duree,60,1,180),avance:borne(c.avance,300,0,900),revJ:borne(c.revJ,120,10,900),revC:borne(c.revC,360,10,900),drop:borne(c.drop,90,20,900),sortie:borne(c.sortie,60,10,600),dispersion:borne(c.dispersion,120,20,900),nomp:String(c.nomp||'').slice(0,30),mode:['infection','pacman','imposteur','pouvoirs','poules'].includes(c.mode)?c.mode:'infection',unique:borne(c.unique,0,0,1),equipes:borne(c.equipes,0,0,3)|0});
function loin(g,de,min,max){let p;for(let i=0;i<80;i++){p=rue(g);const d=dist(p,de);if(d>=min&&d<=max)break}return p}
function nouvelle(g,p,t){const type=pick(['course','tournee','planque','marche']),q={type};
 if(type==='course'||type==='tournee'){const a=loin(g,p.pos,80,250);q.cibles=type==='course'?[a]:[a,loin(g,a,60,180)];let d=0,x=p.pos;for(const c of q.cibles){d+=dist(x,c);x=c}
  q.fin=t+(d/1.7+30)*1000;q.gain=Math.round(d/4);q.titre=type==='course'?'Course : rejoins le point':'Tournée : passe par les 2 points'}
 if(type==='planque'){Object.assign(q,{ref:p.pos,tenu:0,fin:t+90000,gain:40,titre:'Planque : reste immobile 45 secondes'})}
 if(type==='marche'){Object.assign(q,{ref:p.pos,fait:0,but:150,fin:t+150000,gain:45,titre:'Fuite : parcours 150 mètres'})}
 p.quete=q;p.annonce=(p.annonce||0)+1}
function quete(g,p,t,dt){const q=p.quete;if(!q){if(t>=(p.prochaine||g.start+20000))nouvelle(g,p,t);return}
 let ok=false;
 if(q.cibles){if(dist(p.pos,q.cibles[0])<=20)q.cibles.shift();ok=!q.cibles.length}
 else if(q.type==='planque'){if(dist(p.pos,q.ref)>12){q.ref=p.pos;q.tenu=0}else q.tenu+=dt;ok=q.tenu>=45}
 else{const d=dist(p.pos,q.ref);if(d>6){q.fait+=d;q.ref=p.pos}ok=q.fait>=q.but}
 if(ok||t>q.fin){if(ok){p.pts+=q.gain;if(R()<.35)p.jokers.push(pick(JOKERS))}p.bilan={n:(p.bilan?.n||0)+1,ok,gain:q.gain};p.quete=null;p.prochaine=t+60000}}
const POUV={fantome:[300,'joueur'],leurre:[180,'joueur'],brouillage:[420,'joueur'],piege:[200,'*'],radar:[360,'chasseur'],traque:[180,'chasseur'],emp:[300,'chasseur']};
const melanger=a=>a.map(x=>[R(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const ami=(g,a,b)=>(g.cfg.equipes===1)?a.eq===b.eq:a.role===b.role;
const rue=g=>g.rues?.length?pick(g.rues):hasard(g.zone);
const ANIMAUX=['Poules','Renards','Serpents'];
const repartir=g=>melanger(actifs(g)).forEach((p,i)=>p.eq=i%3+1);
const equilibrer=g=>{const l=actifs(g);for(const p of l)if(!(p.eq>0&&p.eq<4))p.eq=[1,2,3].map(e=>[l.filter(x=>x.eq===e).length,e]).sort((a,b)=>a[0]-b[0])[0][1]};
function tirer(g){const l=melanger(actifs(g)),k=g.cfg.equipes;
 const voulu=k>1?k+1:Math.max(2,l.filter(p=>p.role==='chasseur').length),n=Math.max(1,Math.min(voulu,l.length-1));
 l.forEach((p,i)=>{p.role=i<n?'chasseur':'joueur';p.eq=k>1?(i<n?-1:((i-n)/k|0)+1):0});
 g.tirage=(g.tirage||0)+1}
function inverser(g){for(const p of actifs(g))if(!p.caught){p.role=p.role==='joueur'?'chasseur':'joueur';p.seen=null;p.tenu=0}g.swap=now()+(180+R()*180)*1000;info(g,'Inversion ! Les rôles viennent de changer')}
const br=g=>g.cfg.equipes===1&&g.cfg.mode!=='poules';
function surprise(g,t){g.nEv=t+(180+R()*150)*1000;const e=pick(['noir','projecteur','or','largage']);
 if(e==='noir'){g.nJ+=60000;g.nC+=60000;info(g,'Événement : black-out, les révélations sont retardées d’une minute')}
 if(e==='projecteur'){reveler(g,'joueur');reveler(g,'chasseur');info(g,'Événement : projecteur, tout le monde est révélé un instant')}
 if(e==='or'){g.double=t+90000;info(g,'Événement : heure dorée, points de zone doublés')}
 if(e==='largage'){for(let i=0;i<3;i++)g.drops.push({id:uid(),p:rue(g)});g.drops=g.drops.slice(-5);info(g,'Événement : largage de trois drops')}}
function special(g,p,t,dt){
 if(br(g)&&g.pz&&dist(g.pz,p.pos)<=15&&!(g.serie.id===p.id&&g.serie.n>=3)){const d=g.cfg.duree*2000;g.serie={id:p.id,n:g.serie.id===p.id?g.serie.n+1:1};p.pred=p.spy=t+d;g.pz=null;g.nPred=t+d+60000;info(g,'Événement : '+p.nom+' devient chasseur pendant '+Math.round(d/1000)+' secondes')}
 if(g.cfg.mode==='pacman'&&p.role==='joueur'&&g.pac&&dist(g.pac,p.pos)<=30){p.tenu=(p.tenu||0)+dt;if(p.tenu>=60){inverser(g);g.pac=rue(g)}}
 for(const x of g.pieges)if(((g.cfg.equipes===1)?x.eq!==p.eq:x.role!==p.role)&&dist(x.p,p.pos)<=15){x.fini=true;p.expose=t+60000;info(g,p.nom+' est tombé dans un piège')}
 g.pieges=g.pieges.filter(x=>!x.fini)}
function pouvoir(g,me,k){const t=now(),d=POUV[k];if(g.cfg.mode!=='pouvoirs'||!d||(!(g.cfg.equipes===1)&&d[1]!=='*'&&d[1]!==me.role)||(g.cfg.unique&&me.unique!==k))throw'Pouvoir indisponible';
 if(t<g.start+g.cfg.avance*1000)throw'Attends la fin de l’avance';if(t<(me.emp||0))throw'Tes pouvoirs sont brouillés';if(t<(me.cd[k]||0))throw'Pouvoir en recharge';if(!me.pos)throw'Position inconnue';
 const autres=actifs(g).filter(p=>!ami(g,p,me)&&!p.caught&&p.pos);
 if(k==='fantome')me.fantome=t+240000;
 if(k==='leurre'){const a=R()*7;me.seen=[me.pos[0]+.0025*Math.cos(a),me.pos[1]+.0035*Math.sin(a)];me.retard=true}
 if(k==='brouillage')g.brouille=t+45000;
 if(k==='piege')g.pieges.push({p:me.pos,role:me.role,eq:me.eq,id:me.id});
 if(k==='radar')me.spy=t+20000;
 if(k==='traque'){const c=autres.sort((x,y)=>dist(x.pos,me.pos)-dist(y.pos,me.pos))[0];if(!c)throw'Aucune cible';c.seen=c.pos}
 if(k==='emp')autres.forEach(p=>p.emp=t+90000);
 me.cd[k]=t+d[0]*1000}
const SKINS=['#ffffff','#ffd23f','#39ff14','#00e5ff','#ff8c00','#ff2fd0','#b45cff','#ff1f4b','#1e6bff','#000000','#7fffd4','#ff4500','#c0c0c0','#8b0000','#00ff41'],ZONES=['Alpha','Bravo','Charlie','Delta','Echo','Foxtrot'];
function api(b){
 if(b.a==='create'){const z=valide(b.zone);
  let code;do code=Array.from({length:5},()=>pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('');while(G.has(code));
  const h=joueur(b.nom);h.role='chasseur';
  G.set(code,{code,cree:now(),host:h.id,zone:z,status:'lobby',p:new Map([[h.token,h]]),msgs:[],mid:0,drops:[],zones:[],
   cfg:reglage(b.cfg)});
  return{code,token:h.token}}
 const g=G.get(String(b.code).toUpperCase());if(!g)throw'Code inconnu ou partie expirée';
 if(b.a==='join'){if(g.status!=='lobby')throw'La partie a déjà commencé';if(g.p.size>=30)throw'Partie complète';const p=joueur(b.nom);g.p.set(p.token,p);return{code:g.code,token:p.token}}
 const me=g.p.get(b.token);if(!me||me.left)throw'Tu ne fais plus partie de cette partie';
 const run=g.status==='run';let note;
 if(SKINS.includes(b.skin))me.skin=b.skin;
 if(b.a==='sync'&&Array.isArray(b.pos)&&b.pos.every(Number.isFinite)){if(run&&me.pos&&!me.caught){const d=dist(me.pos,b.pos);if(d>4)me.d+=d}me.pos=b.pos;if(g.status==='lobby')me.seen=null}
 if(b.a==='modifie'&&g.host===me.id&&g.status==='lobby'){g.rues=null;g.zone=valide(b.zone);g.cfg=reglage(b.cfg);actifs(g).forEach(p=>p.eq=0)}
 const basse=g.status==='lobby'&&g.cfg.mode==='poules';if(basse){equilibrer(g);const p=actifs(g).find(p=>p.id===b.pid);if(b.a==='role'&&g.host===me.id&&p)p.eq=p.eq%3+1;if(b.a==='tirage'&&g.host===me.id)repartir(g)}
 if(b.a==='tirage'&&!basse&&g.cfg.mode!=='imposteur'&&g.cfg.equipes!==1&&g.host===me.id&&g.status==='lobby')tirer(g);
 if(run&&b.a==='pouvoir'&&!me.caught){pouvoir(g,me,b.k);note='Pouvoir activé'}
 if(b.a==='rues'&&g.host===me.id&&Array.isArray(b.l))g.rues=b.l.slice(0,900).filter(p=>Array.isArray(p)&&p.every(Number.isFinite)&&dedans(p,g.zone));
 if(typeof b.ban==='string'&&/^\d{1,2}$/.test(b.ban))me.ban=b.ban;
 for(const k of['fx','ti'])if(/^\d$/.test(b[k]))me[k]=b[k];
 if(b.a==='role'&&!basse&&g.host===me.id&&g.status==='lobby'){const p=actifs(g).find(p=>p.id===b.pid);if(p)p.role=p.role==='joueur'?'chasseur':'joueur'}
 if(b.a==='start'&&g.host===me.id&&g.status==='lobby'){if(g.cfg.equipes>1&&actifs(g).some(p=>!p.eq))tirer(g);
  if(g.cfg.mode==='poules'){if(actifs(g).length<3)throw'Il faut au moins 3 joueurs';equilibrer(g);if(new Set(actifs(g).map(p=>p.eq)).size<3)repartir(g);g.cfg.equipes=1}
  const r=actifs(g).map(p=>p.role);if((g.cfg.equipes===1)){if(r.length<=(g.cfg.equipes===1))throw'Pas assez de joueurs pour former deux équipes';if(!['pouvoirs','poules'].includes(g.cfg.mode))g.cfg.mode='infection';melanger(actifs(g)).forEach((p,i)=>{p.role='joueur';if(g.cfg.mode!=='poules')p.eq=i+1})}
  else if(!r.includes('joueur')||!r.includes('chasseur'))throw'Il faut au moins un joueur et un chasseur';
  const t=now(),c=t+g.cfg.avance*1000;g.disp=0;g.pz=null;g.serie={n:0};
  for(const p of actifs(g))p.jokers=g.cfg.mode==='infection'?[...JOKERS]:[];
  for(const p of actifs(g))p.unique=pick(Object.keys(POUV).filter(k=>['*',p.role].includes(POUV[k][1])));
  Object.assign(g,{pieges:[],swap:t+g.cfg.avance*1000+240000,pac:g.cfg.mode==='pacman'?rue(g):null,status:'run',start:t,last:t,nJ:c+g.cfg.revJ*1000,nC:c+g.cfg.revC*1000,nZone:t+30000,nDrop:t+20000})}
  if(g.cfg.mode==='imposteur'){g.disp=now()+g.cfg.dispersion*1000;g.start=g.disp;for(const p of actifs(g))p.role='joueur';const c2=g.disp+g.cfg.avance*1000;g.nJ=c2+g.cfg.revJ*1000;g.nC=c2+g.cfg.revC*1000}
  g.nPred=now()+g.cfg.avance*1000+60000;g.nEv=now()+g.cfg.avance*1000+150000
 if(b.a==='chat'){const canal=me.caught&&g.status==='run'?'spectateur':b.canal==='equipe'?((g.cfg.equipes===1)?'eq'+me.eq:me.role):'commun',text=String(b.text||'').slice(0,300),au=String(b.audio||'');
  const audio=au.length<15e5&&/^data:(audio|video)\/[\w.+-]+(;codecs=[\w.,-]+)?;base64,[A-Za-z0-9+\/=]+$/.test(au)?au:undefined;
  const im=String(b.img||''),img=im.length<9e5&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(im)?im:undefined;
  if(text||audio||img){g.msgs.push({id:++g.mid,canal,pid:me.id,nom:me.nom,text,audio,img});const a=g.msgs.filter(m=>m.audio||m.img);if(a.length>25){delete a[0].audio;delete a[0].img}}}
 if(run&&b.a==='ramasser'&&!me.caught){const d=g.drops.find(d=>d.id===b.drop);
  if(!d||!me.pos||dist(d.p,me.pos)>20)throw'Approche-toi à moins de 20 m du drop';
  g.drops=g.drops.filter(x=>x!==d);const t=now();
  const manque=JOKERS.filter(j=>!me.jokers.includes(j));
  if(R()<.03){me.jokers.push('missile');note='Joker obtenu : missile'}
  else if(g.cfg.mode==='infection'?manque.length:R()<.65){const j=pick(g.cfg.mode==='infection'?manque:JOKERS);me.jokers.push(j);note='Joker obtenu : '+j}
  else{const e=pick(EVENTS);
   if(e==='flash'){reveler(g,'joueur');reveler(g,'chasseur');info(g,'Événement : toutes les positions sont révélées')}
   if(e==='double'){g.double=t+60000;info(g,'Événement : points de zone doublés pendant 1 minute')}
   if(e==='melange'){const l=actifs(g).filter(p=>p.role==='joueur'&&!p.caught&&p.pos),pos=l.map(p=>p.pos),k=1+(R()*(l.length-1)|0);l.forEach((p,i)=>p.seen=pos[(i+k)%l.length]);info(g,'Événement : les positions des joueurs sont mélangées')}
   note='Événement déclenché !'}}
 if(b.a==='reconnecter'&&me.hs<=now())me.hs=0;
 if(run&&b.a==='joker'&&!me.caught){const i=me.jokers.indexOf(b.j);if(i>=0){
  if(b.j==='missile'){const c=actifs(g).filter(p=>p!==me&&(b.pid?p.id===b.pid:b.eq?p.eq===b.eq&&p.eq!==me.eq:p.role===b.camp&&!ami(g,p,me)));if(!c.length)throw'Cible introuvable';c.forEach(p=>p.hs=now()+15000);info(g,'Un missile a été lancé')}
  me.jokers.splice(i,1);if(b.j==='radar')me.spy=now()+60000;else if(b.j!=='missile')me[b.j]=true;note='Joker activé'}}
 if(run&&b.a==='pris'&&['chasseur','spectateur'].includes(b.choix)&&me.role==='joueur'&&!me.caught){me.caught=true;info(g,me.nom+' a été attrapé');
  const c=actifs(g).filter(p=>p.role==='chasseur'&&p.pos&&me.pos).sort((x,y)=>dist(x.pos,me.pos)-dist(y.pos,me.pos))[0];if(c)c.score+=100;
  if(b.choix==='chasseur'&&g.cfg.mode==='infection'&&!(g.cfg.equipes===1)){Object.assign(me,{ex:true,caught:false,role:'chasseur',seen:null,out:false});info(g,me.nom+' rejoint les chasseurs')}}
 if(run&&b.a==='sonar'&&(me.role==='chasseur'||me.pred>now())&&me.pos){const t=now();if(t<g.start+g.cfg.avance*1000||t<(me.sonar||0))throw'Sonar pas encore prêt';
  const d=Math.min(...actifs(g).filter(p=>p.role==='joueur'&&!p.caught&&p.pos).map(p=>dist(p.pos,me.pos)));if(!isFinite(d))throw'Aucun joueur détecté';me.sonar=t+120000;note='Sonar : joueur le plus proche à environ '+Math.max(50,Math.round(d/50)*50)+' m'}
 if(b.a==='vote'&&run){me.vote=!me.vote;if(actifs(g).filter(p=>p.vote).length>actifs(g).length/2)fin(g,'Partie annulée par vote')}
 if(b.a==='quit'){me.left=true;info(g,me.nom+' a quitté la partie');const r=actifs(g);if(!r.length)G.delete(g.code);else{if(g.host===me.id)g.host=r[0].id;if(run&&!(g.cfg.equipes===1)&&!r.some(p=>p.role==='chasseur'))fin(g,'Plus aucun chasseur')}return{}}
 tick(g);return{...vue(g,me,+b.after||0),note}}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{
 if(q.method==='POST'&&q.url==='/api'){let s='';q.on('data',d=>{s+=d;if(s.length>16e5)q.destroy()});return q.on('end',()=>{let c=200,o;try{o=api(JSON.parse(s))}catch(e){c=400;o={error:typeof e==='string'?e:'Requête invalide'}}r.writeHead(c,{'Content-Type':'application/json'});r.end(JSON.stringify(o))})}
 const f=path.basename(q.url.split('?')[0])||'index.html';
 if(f==='manifest.webmanifest'){r.writeHead(200,{'Content-Type':TYPES['.webmanifest'],'Cache-Control':'no-store'});return r.end(JSON.stringify({name:'Urban Manhunt',short_name:'Manhunt',lang:'fr',id:'./',start_url:'./',display:'standalone',background_color:'#000000',theme_color:'#000000',icons:[192,512].map(n=>({src:`icon-${n}.png`,sizes:`${n}x${n}`,type:'image/png'}))}))}
 fs.readFile(path.join(__dirname,'public',f),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(d)})
}).listen(process.env.PORT||3000,()=>console.log('Urban Manhunt sur le port '+(process.env.PORT||3000)));
