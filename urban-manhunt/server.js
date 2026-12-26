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
const joueur=nom=>({id:uid().slice(0,8),token:uid(),nom:String(nom||'Joueur').slice(0,16),role:'joueur',pos:null,seen:null,path:[],score:0,pts:0,d:0,jokers:[],spy:0,vie:0});
function fin(g,motif){if(g.status==='end')return;g.status='end';g.motif=motif;g.finAt=now()}
function reveler(g,role){for(const p of actifs(g)){if(p.role!==role||p.caught||!p.pos)continue;
 if(p.retard){p.retard=false;continue}
 let s=p.pos;if(p.decale){p.decale=false;const a=R()*7;s=[s[0]+200*Math.cos(a)/111320,s[1]+200*Math.sin(a)/(111320*Math.cos(s[0]*Math.PI/180))]}p.seen=s}}
function tick(g){
 if(g.status!=='run')return;const t=now(),dt=(t-g.last)/1000;g.last=t;
 const chasse=g.start+g.cfg.avance*1000,joueurs=actifs(g).filter(p=>p.role==='joueur');
 if(t>=chasse+g.cfg.duree*60000)return fin(g,'Temps écoulé : les survivants gagnent');
 if(!joueurs.some(p=>!p.caught))return fin(g,'Tous les joueurs sont attrapés : les chasseurs gagnent');
 g.zones=g.zones.filter(z=>z.fin>t);
 if(t>=g.nZone){g.nZone=t+75000;g.zones.push({p:hasard(g.zone),r:25,fin:t+(60+R()*60)*1000});info(g,'Une zone à points vient d’apparaître')}
 if(t>=g.nDrop){g.nDrop=t+g.cfg.drop*1000;if(g.drops.length<3){g.drops.push({id:uid(),p:hasard(g.zone)});info(g,'Un drop est tombé sur la carte')}}
 const sprint=g.cfg.duree>3&&chasse+g.cfg.duree*60000-t<=180000,k=sprint?500:1000;
 if(sprint&&!g.sprint){g.sprint=true;g.nJ=Math.min(g.nJ,t+g.cfg.revJ*k);g.nC=Math.min(g.nC,t+g.cfg.revC*k);info(g,'Sprint final : les révélations vont deux fois plus vite')}
 if(t>=chasse){
  if(t>=g.nJ){g.nJ=t+g.cfg.revJ*k;reveler(g,'joueur')}
  if(t>=g.nC){g.nC=t+g.cfg.revC*k;reveler(g,'chasseur')}}
 for(const p of actifs(g)){if(p.caught||!p.pos)continue;
  const out=!dedans(p.pos,g.zone);if(out&&!p.out)info(g,p.nom+' est sorti de la zone : position visible en direct');p.out=out;
  if(p.role==='joueur'){p.vie+=dt;if(!out&&g.zones.some(z=>dist(z.p,p.pos)<=z.r))p.pts+=dt*(g.double>t?2:1)}
  if(!p.path.length||t-p.path.at(-1)[2]>=3000)p.path.push([...p.pos,t])}
}
setInterval(()=>{for(const[c,g]of G){tick(g);if(now()-g.cree>432e5)G.delete(c)}},1000);
const score=p=>Math.round(p.pts+p.vie/10+p.score);
function vue(g,me,after){
 const t=now(),chasse=g.start+g.cfg.avance*1000,attente=g.status==='run'&&t<chasse,s=x=>Math.max(0,Math.ceil((x-t)/1000));
 const players=actifs(g).map(p=>{
  const live=g.status!=='run'||p===me||p.role===me.role||p.out||me.caught||(me.spy>t&&p.role==='chasseur');
  const cache=(attente&&me.role==='chasseur'&&p.role!==me.role)||p.caught&&g.status==='run';
  return{id:p.id,nom:p.nom,role:p.role,out:!!p.out,caught:!!p.caught,live,pos:cache?null:live?p.pos:p.seen}});
 const danger=g.status==='run'&&!attente&&me.role==='joueur'&&!me.caught&&!!me.pos&&actifs(g).some(p=>p.role==='chasseur'&&p.pos&&dist(p.pos,me.pos)<=100);
 const v={danger,sonar:s(me.sonar||0),status:g.status,code:g.code,cfg:g.cfg,zone:g.zone,host:g.host===me.id,players,
  me:{id:me.id,role:me.role,jokers:me.jokers,caught:!!me.caught,vote:!!me.vote,score:score(me)},
  votes:[actifs(g).filter(p=>p.vote).length,Math.floor(actifs(g).length/2)+1],
  drops:me.role==='joueur'?g.drops:[],zones:g.zones.map(z=>({p:z.p,r:z.r,reste:s(z.fin)})),
  avance:attente?s(chasse):0,reste:s(chasse+g.cfg.duree*60000),revJ:s(g.nJ),revC:s(g.nC),
  msgs:g.msgs.filter(m=>m.id>after&&['info','commun',me.caught?'spectateur':me.role].includes(m.canal))};
 if(g.status==='end')v.end={motif:g.motif,debut:g.start,total:Math.round((g.finAt-g.start)/1000),rang:[...g.p.values()].map(p=>({id:p.id,nom:p.nom,role:p.ex?'joueur':p.role,score:score(p),zone:Math.round(p.pts),vie:Math.round(p.vie),d:Math.round(p.d),path:p.path})).sort((a,b)=>b.score-a.score)};
 return v}
function api(b){
 if(b.a==='create'){const z=b.zone;if(!Array.isArray(z)||z.length<3||z.length>40||!z.every(p=>Array.isArray(p)&&p.every(Number.isFinite)))throw'Place au moins 3 balises';
  let code;do code=Array.from({length:5},()=>pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('');while(G.has(code));
  const h=joueur(b.nom),c=b.cfg||{};h.role='chasseur';
  G.set(code,{code,cree:now(),host:h.id,zone:z,status:'lobby',p:new Map([[h.token,h]]),msgs:[],mid:0,drops:[],zones:[],
   cfg:{duree:borne(c.duree,20,1,180),avance:borne(c.avance,120,0,900),revJ:borne(c.revJ,120,10,900),revC:borne(c.revC,180,10,900),drop:borne(c.drop,90,20,900)}});
  return{code,token:h.token}}
 const g=G.get(String(b.code).toUpperCase());if(!g)throw'Code inconnu ou partie expirée';
 if(b.a==='join'){if(g.status!=='lobby')throw'La partie a déjà commencé';if(g.p.size>=30)throw'Partie complète';const p=joueur(b.nom);g.p.set(p.token,p);return{code:g.code,token:p.token}}
 const me=g.p.get(b.token);if(!me||me.left)throw'Tu ne fais plus partie de cette partie';
 const run=g.status==='run';let note;
 if(b.a==='sync'&&Array.isArray(b.pos)&&b.pos.every(Number.isFinite)){if(run&&me.pos&&!me.caught){const d=dist(me.pos,b.pos);if(d>4)me.d+=d}me.pos=b.pos;if(g.status==='lobby')me.seen=null}
 if(b.a==='role'&&g.host===me.id&&g.status==='lobby'){const p=actifs(g).find(p=>p.id===b.pid);if(p)p.role=p.role==='joueur'?'chasseur':'joueur'}
 if(b.a==='start'&&g.host===me.id&&g.status==='lobby'){const r=actifs(g).map(p=>p.role);if(!r.includes('joueur')||!r.includes('chasseur'))throw'Il faut au moins un joueur et un chasseur';
  const t=now(),c=t+g.cfg.avance*1000;Object.assign(g,{status:'run',start:t,last:t,nJ:c+g.cfg.revJ*1000,nC:c+g.cfg.revC*1000,nZone:t+30000,nDrop:t+20000})}
 if(b.a==='chat'){const canal=me.caught&&g.status==='run'?'spectateur':b.canal==='equipe'?me.role:'commun',text=String(b.text||'').slice(0,300),au=String(b.audio||'');
  const audio=au.length<15e5&&/^data:(audio|video)\/[\w.+-]+(;codecs=[\w.,-]+)?;base64,[A-Za-z0-9+\/=]+$/.test(au)?au:undefined;
  if(text||audio){g.msgs.push({id:++g.mid,canal,pid:me.id,nom:me.nom,text,audio});const a=g.msgs.filter(m=>m.audio);if(a.length>25)delete a[0].audio}}
 if(run&&b.a==='ramasser'&&me.role==='joueur'&&!me.caught){const d=g.drops.find(d=>d.id===b.drop);
  if(!d||!me.pos||dist(d.p,me.pos)>20)throw'Approche-toi à moins de 20 m du drop';
  g.drops=g.drops.filter(x=>x!==d);const t=now();
  if(R()<.65){const j=pick(JOKERS);me.jokers.push(j);note='Joker obtenu : '+j}
  else{const e=pick(EVENTS);
   if(e==='flash'){reveler(g,'joueur');reveler(g,'chasseur');info(g,'Événement : toutes les positions sont révélées')}
   if(e==='double'){g.double=t+60000;info(g,'Événement : points de zone doublés pendant 1 minute')}
   if(e==='melange'){const l=actifs(g).filter(p=>p.role==='joueur'&&!p.caught&&p.pos),pos=l.map(p=>p.pos),k=1+(R()*(l.length-1)|0);l.forEach((p,i)=>p.seen=pos[(i+k)%l.length]);info(g,'Événement : les positions des joueurs sont mélangées')}
   note='Événement déclenché !'}}
 if(run&&b.a==='joker'&&!me.caught){const i=me.jokers.indexOf(b.j);if(i>=0){me.jokers.splice(i,1);if(b.j==='radar')me.spy=now()+60000;else me[b.j]=true;note='Joker activé'}}
 if(run&&b.a==='pris'&&['chasseur','spectateur'].includes(b.choix)&&me.role==='joueur'&&!me.caught){me.caught=true;info(g,me.nom+' a été attrapé');
  const c=actifs(g).filter(p=>p.role==='chasseur'&&p.pos&&me.pos).sort((x,y)=>dist(x.pos,me.pos)-dist(y.pos,me.pos))[0];if(c)c.score+=100;
  if(b.choix==='chasseur'){Object.assign(me,{ex:true,caught:false,role:'chasseur',jokers:[],seen:null,out:false});info(g,me.nom+' rejoint les chasseurs')}}
 if(run&&b.a==='sonar'&&me.role==='chasseur'&&me.pos){const t=now();if(t<g.start+g.cfg.avance*1000||t<(me.sonar||0))throw'Sonar pas encore prêt';
  const d=Math.min(...actifs(g).filter(p=>p.role==='joueur'&&!p.caught&&p.pos).map(p=>dist(p.pos,me.pos)));if(!isFinite(d))throw'Aucun joueur détecté';me.sonar=t+120000;note='Sonar : joueur le plus proche à environ '+Math.max(50,Math.round(d/50)*50)+' m'}
 if(b.a==='vote'&&run){me.vote=!me.vote;if(actifs(g).filter(p=>p.vote).length>actifs(g).length/2)fin(g,'Partie annulée par vote')}
 if(b.a==='quit'){me.left=true;info(g,me.nom+' a quitté la partie');const r=actifs(g);if(!r.length)G.delete(g.code);else{if(g.host===me.id)g.host=r[0].id;if(run&&!r.some(p=>p.role==='chasseur'))fin(g,'Plus aucun chasseur')}return{}}
 tick(g);return{...vue(g,me,+b.after||0),note}}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{
 if(q.method==='POST'&&q.url==='/api'){let s='';q.on('data',d=>{s+=d;if(s.length>16e5)q.destroy()});return q.on('end',()=>{let c=200,o;try{o=api(JSON.parse(s))}catch(e){c=400;o={error:typeof e==='string'?e:'Requête invalide'}}r.writeHead(c,{'Content-Type':'application/json'});r.end(JSON.stringify(o))})}
 const f=path.basename(q.url.split('?')[0])||'index.html';
 fs.readFile(path.join(__dirname,'public',f),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(d)})
}).listen(process.env.PORT||3000,()=>console.log('Urban Manhunt sur le port '+(process.env.PORT||3000)));
