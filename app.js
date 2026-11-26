import Chart from 'chart.js/auto';

let started=false;

/* Lógica do app (chat, parser, painel, gráficos, persistência). Roda uma única vez, após o React montar o markup. */
export function startApp(){
if(started)return;started=true;
const $=s=>document.querySelector(s),K='finm-v2',pad=n=>String(n).padStart(2,'0');
const brl=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const cur=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const addM=(ym,n)=>{let[y,m]=ym.split('-').map(Number);m+=n-1;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+pad(m+1)};
const mdiff=(a,b)=>{const[ya,ma]=a.split('-').map(Number),[yb,mb]=b.split('-').map(Number);return(yb-ya)*12+(mb-ma)};
const mlabel=ym=>new Date(+ym.slice(0,4),+ym.slice(5)-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
const fm=n=>n.toFixed(1).replace('.',',');
/* ESTRUTURA: gastosFixos = lista mestra (inicio/fim); pagos[YYYY-MM][idFixo] = baixa do mês;
   transacoesMensais[YYYY-MM] = receitas, variáveis e aportes; metas[0] = Reserva de Emergência. */
let S,sel=cur(),tab='geral',charts={};
function seed(){const c=cur();S={gastosFixos:['Aluguel|Moradia|10','Parcela do carro|Transporte|15','Internet|Moradia|20','Plano de saúde|Saúde|25'].map((s,i)=>{const a=s.split('|');return{id:'f'+(i+1),nome:a[0],valor:0,dia:+a[2],cat:a[1],inicio:c}}),pagos:{},debitos:{},transacoesMensais:{},metas:[{id:'reserva',nome:'Reserva de Emergência',alvo:0,prazo:null,ini:0},{id:'m1',nome:'Viagem',alvo:0,prazo:addM(c,12),ini:0},{id:'m2',nome:'Trocar de Carro',alvo:0,prazo:addM(c,24),ini:0}],chat:[],labels:{},chartCfg:{}}}
function seedDemo(){
 const c=cur(),p=addM(c,-1),td=new Date().getDate();
 const t=(ym,d,tipo,valor,cat,desc,x)=>Object.assign({id:uid(),tipo,valor,cat,data:ym+'-'+pad(ym===c?Math.min(d,td):d),desc},x||{});
 S={gastosFixos:[{id:'f1',nome:'Aluguel',valor:1500,dia:10,cat:'Moradia',inicio:addM(c,-2)},{id:'f2',nome:'Parcela do carro',valor:850,dia:15,cat:'Transporte',inicio:addM(c,-2)},{id:'f3',nome:'Internet',valor:100,dia:20,cat:'Moradia',inicio:addM(c,-2)},{id:'f4',nome:'Plano de saúde',valor:250,dia:25,cat:'Saúde',inicio:addM(c,-2)},{id:'f5',nome:'Academia',valor:110,dia:8,cat:'Saúde',inicio:addM(c,-2)}],
 pagos:{[p]:{f1:1,f2:1,f3:1,f4:1,f5:1},[c]:{f1:1,f5:1}},
 transacoesMensais:{[p]:[t(p,5,'receita',4500,'Salário','Salário'),t(p,8,'variavel',420,'Alimentação','Mercado'),t(p,11,'variavel',60,'Transporte','Uber'),t(p,19,'variavel',150,'Lazer','Cinema e bar'),t(p,21,'variavel',140,'Alimentação','Restaurante'),t(p,6,'aporte',400,'Reserva de Emergência','Aporte: Reserva',{metaId:'reserva'})],
 [c]:[t(c,5,'receita',4500,'Salário','Salário'),t(c,12,'receita',300,'Outras receitas','Freela'),t(c,6,'variavel',45.9,'Alimentação','Almoço',{pay:'Débito'}),t(c,7,'variavel',380,'Alimentação','Mercado'),t(c,9,'variavel',22,'Transporte','Uber'),t(c,13,'variavel',64,'Lazer','Cinema'),t(c,14,'variavel',78.4,'Saúde','Farmácia'),t(c,16,'variavel',120,'Alimentação','Restaurante'),t(c,18,'variavel',180,'Transporte','Gasolina'),t(c,20,'variavel',58,'Alimentação','Ifood'),t(c,6,'aporte',500,'Reserva de Emergência','Aporte: Reserva',{metaId:'reserva'}),t(c,6,'aporte',200,'Viagem','Aporte: Viagem',{metaId:'m1'})]},
 metas:[{id:'reserva',nome:'Reserva de Emergência',alvo:0,prazo:null,ini:8000},{id:'m1',nome:'Viagem',alvo:6000,prazo:addM(c,9),ini:1200},{id:'m2',nome:'Trocar de Carro',alvo:30000,prazo:addM(c,24),ini:3500}],chat:[]};
}
try{const r=localStorage.getItem(K);if(r)S=JSON.parse(r)}catch(e){}
if(!S||!S.gastosFixos)seed();S.labels=S.labels||{};S.debitos=S.debitos||{};S.chartCfg=S.chartCfg||{};S.cartao=S.cartao||{};S.cartaoVenc=S.cartaoVenc||10;
const save=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}};

/* ---- cálculos ---- */
const txs=ym=>S.transacoesMensais[ym]||[];
const fixosDe=ym=>S.gastosFixos.filter(f=>f.inicio<=ym&&(!f.fim||f.fim>=ym));
const isPago=(ym,id)=>!!(S.pagos[ym]&&S.pagos[ym][id]);
const setPago=(ym,id,v)=>{(S.pagos[ym]=S.pagos[ym]||{})[id]=v?1:0};
const sm=(a,tp)=>a.filter(x=>x.tipo===tp).reduce((s,x)=>s+x.valor,0);
function calc(ym){
 const fx=fixosDe(ym),t=txs(ym),fixT=fx.reduce((s,f)=>s+f.valor,0),fixPago=fx.filter(f=>isPago(ym,f.id)).reduce((s,f)=>s+f.valor,0);
 const rec=sm(t,'receita'),vv=t.filter(x=>x.tipo==='variavel'),vari=vv.reduce((s,x)=>s+meu(x),0),apo=sm(t,'aporte'),debFix=fx.filter(f=>isPago(ym,f.id)&&isDeb(ym,f.id)).reduce((s,f)=>s+f.valor,0),debVar=vv.filter(x=>x.deb&&boxOf(x)!=='credito').reduce((s,x)=>s+meu(x),0)+cardDeb(ym);
 return{rec,fixT,fixPago,fixPend:fixT-fixPago,vari,apo,livre:rec-fixT-vari,conta:rec-debFix-debVar};
}
function atual(m,ym){let s=m.ini||0;for(const k in S.transacoesMensais)if(k<=ym)s+=S.transacoesMensais[k].filter(x=>x.tipo==='aporte'&&x.metaId===m.id).reduce((a,x)=>a+x.valor,0);return s}
const alvoDe=(m,ym)=>m.id==='reserva'?(m.alvo>0?m.alvo:6*calc(ym).fixT):m.alvo;
const patr=ym=>S.metas.reduce((s,m)=>s+atual(m,ym),0);
function catGastos(ym){const o={};fixosDe(ym).forEach(f=>o[f.cat]=(o[f.cat]||0)+f.valor);txs(ym).filter(x=>x.tipo==='variavel').forEach(x=>o[x.cat]=(o[x.cat]||0)+meu(x));return o}
function tip(c){
 if(!c.rec)return'Cadastre a receita do mês para eu analisar a regra 50-30-20.';
 const p=Math.round(c.fixT/c.rec*100),g=Math.round(c.apo/c.rec*100);
 return p>50?'🌡️ Seus gastos fixos consomem '+p+'% da renda (ideal: até 50%). Dicas: renegocie internet e plano, revise assinaturas e tente aumentar a renda.':'🌡️ Fixos em '+p+'% da renda: dentro do limite de 50%. '+(g<20?'Tente guardar 20% (hoje '+g+'%).':'Você já guarda 20% ou mais, parabéns!');
}

/* ---- parser ---- */
const CATS={'Alimentação':'almoco|jantar|lanche|cafe|restaurante|ifood|mercado|supermercado|padaria|comida|pizza|feira','Moradia':'aluguel|condominio|luz|energia|agua|gas|internet|iptu|reforma|moveis','Transporte':'uber|99|gasolina|combustivel|onibus|metro|estacionamento|pedagio|carro|ipva|mecanico','Lazer':'cinema|bar|show|viagem|netflix|spotify|streaming|festa|balada|ingresso','Saúde':'farmacia|remedio|medico|consulta|dentista|academia|plano de saude|plano|exame','Educação':'curso|escola|faculdade|livro|mensalidade','Compras':'tenis|roupa|camisa|sapato|presente|loja|fone'};
const findCat=n=>{for(const c in CATS)if(new RegExp('\\b('+CATS[c]+')s?\\b').test(n))return c;return null};
function toNum(s){if(s.includes('.')&&s.includes(','))return parseFloat(s.replace(/\./g,'').replace(',','.'));if(s.includes(','))return parseFloat(s.replace(',','.'));if(s.includes('.'))return/\.\d{3}$/.test(s)?parseFloat(s.replace('.','')):parseFloat(s);return parseFloat(s)}
function getVal(n){
 const r=n.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?/g,' ').replace(/\bdia\s+\d{1,2}\b/g,' ').replace(/(\d{1,2})\s*(x|vezes)\b/g,' '),m=r.match(/(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(mil\b|k\b)?/);
 if(m){let v=toNum(m[1]);if(m[2])v*=1000;return v||0}return/\bmil\b/.test(r)?1000:0;
}
function getDate(n){
 const now=new Date(),y=+sel.slice(0,4),mo=+sel.slice(5)-1;let b=sel===cur()?now:new Date(y,mo,1),m;
 if(/anteontem/.test(n))b=new Date(now-2*864e5);else if(/\bontem\b/.test(n))b=new Date(now-864e5);else if(/\bhoje\b/.test(n))b=now;
 else if(m=n.match(/\b(\d{1,2})\/(\d{1,2})\b/))b=new Date(now.getFullYear(),+m[2]-1,+m[1]);else if(m=n.match(/\bdia\s+(\d{1,2})\b/))b=new Date(y,mo,+m[1]);
 return b.getFullYear()+'-'+pad(b.getMonth()+1)+'-'+pad(b.getDate());
}
const nameMatch=(o,n)=>n.includes(norm(o.nome))||norm(o.nome).split(' ').filter(x=>x.length>3).some(x=>n.includes(x));
const cleanDesc=t=>{let d=t.replace(/^\s*(gastei|paguei|comprei|recebi|ganhei|entrou)\s+/i,'').replace(/\s+/g,' ').trim();return cap(d.length>40?d.slice(0,40)+'…':d)};
function say(t,c){S.chat.push({r:'a',t,c})}
function addTx(o){o.id=uid();addPessoas(o.div);const k=o.data.slice(0,7);(S.transacoesMensais[k]=S.transacoesMensais[k]||[]).push(o);sel=k;return o}
const CARD={receita:['💰','Receita','+'],variavel:['🧾','Despesa variável','−'],aporte:['🐷','Aporte guardado','→'],fixo:['📌','Gasto fixo','−']};

function handle(text){
 const n=norm(text),v=getVal(n);let m;
 if(!/\b(guardei|coloquei|aportei|depositei|separei|poupei|guardar)\b/i.test(text)&&(m=text.match(/(?:meta|alvo|objetivo)\s+(?:d[ae]\s+)?(?:a\s+)?reserva[^\d]*(\d[\d.,]*)\s*(mil)?(?:.*?(\d{1,2})\/(\d{4}))?/i))){const r=S.metas[0];r.alvo=toNum(m[1])*(m[2]?1000:1);if(m[4])r.prazo=m[4]+'-'+pad(+m[3]);tab='metas';const d=r.prazo?mdiff(cur(),r.prazo):null;say('🛟 Meta da reserva: '+brl(r.alvo)+(r.prazo?' até '+mlabel(r.prazo):'')+'. '+(d!==null&&d>0?'Guarde cerca de '+brl(Math.max(0,r.alvo-atual(r,sel))/d)+' por mês.':'Defina um prazo (✏️ na reserva) para eu calcular quanto guardar por mês.'));return}
 if(m=text.match(/(?:criar|nova|adicionar)\s+meta\s*:?\s*(.+?)\s+(?:de\s+)?(?:r\$\s*)?(\d[\d.,]*)\s*(mil)?(?:.*?(\d{1,2})\/(\d{4}))?/i)){
  const alvo=toNum(m[2])*(m[3]?1000:1),prazo=m[5]?m[5]+'-'+pad(+m[4]):addM(cur(),12),meta={id:uid(),nome:cap(m[1].trim()),alvo,prazo,ini:0};
  S.metas.push(meta);tab='metas';say('🎯 Meta “'+meta.nome+'” criada: '+brl(alvo)+' até '+mlabel(prazo)+'. Para chegar lá, guarde cerca de '+brl(alvo/Math.max(1,mdiff(cur(),prazo)))+' por mês.');return;
 }
 if(/\b(paguei|pago|quitei|baixa)\b/.test(n)){
  const fx=fixosDe(sel).filter(f=>nameMatch(f,n));
  if(fx.length){const f=fx.find(x=>!isPago(sel,x.id))||fx[0];setPago(sel,f.id,true);tab='fixos';askFix(f);const c=calc(sel);say('✅ “'+f.nome+'” marcado como pago em '+mlabel(sel)+' ('+brl(f.valor)+'). '+(c.fixPend>0?'Ainda faltam '+brl(c.fixPend)+' de fixos.':'Todos os fixos do mês estão pagos! 🎉'));return;}
 }
 if(/posso (gastar|comprar)|da pra gastar/.test(n)&&v){
  const c=calc(sel),fim=c.livre-v;
  say((fim>=0?'✅ Pode, sim! ':'❌ Melhor não: ')+'Seu Saldo Livre em '+mlabel(sel)+' é '+brl(c.livre)+' (já descontei fixos de '+brl(c.fixT)+', sendo '+brl(c.fixPend)+' ainda pendentes e variáveis; o dinheiro guardado não entra). '+(fim>=0?'Depois de gastar '+brl(v)+', sobram '+brl(fim)+'.':'Passaria '+brl(-fim)+' do que sobra.'));return;
 }
 if(/fatura/.test(n)&&/(por dia|diari|quanto)/.test(n)){const r=faturaInfo(sel);tab='cartao';say(r.msg);return}if(/resumo/.test(n)){const c=calc(sel);tab='geral';say('📋 '+cap(mlabel(sel))+'\nReceitas: '+brl(c.rec)+'\nFixos: '+brl(c.fixT)+' (pago '+brl(c.fixPago)+', falta '+brl(c.fixPend)+')\nVariáveis: '+brl(c.vari)+'\nGuardado: '+brl(c.apo)+'\nSaldo livre: '+brl(c.livre)+'\n\n'+tip(c));return}
 if(/pendente|falta pagar|vencim|a pagar|vencid/.test(n)&&!/paguei/.test(n)){const p=fixosDe(sel).filter(f=>!isPago(sel,f.id));tab='fixos';say(p.length?'🔔 Fixos pendentes em '+mlabel(sel)+':\n'+p.map(f=>'• '+f.nome+' — dia '+f.dia+' — '+brl(f.valor)).join('\n'):'🎉 Nenhum fixo pendente em '+mlabel(sel)+'.');return}
 if(/reserva|emergencia/.test(n)&&/(cobre|quantos meses|seguranca|meses)/.test(n)){const r=S.metas[0],a=atual(r,sel),c=calc(sel).fixT;tab='metas';say(c?'🛟 Sua reserva de '+brl(a)+' cobre '+fm(a/c)+' meses dos seus gastos fixos ('+brl(c)+'/mês). A meta ideal é 6 meses.':'Cadastre gastos fixos para eu calcular a cobertura da reserva.');return}
 if(/saldo livre|quanto (me )?(sobra|resta)|sobrou/.test(n)){say('💸 Seu Saldo Livre em '+mlabel(sel)+' é '+brl(calc(sel).livre)+'.');return}
 if(/quanto gastei/.test(n)){const c=findCat(n),o=catGastos(sel),tot=Object.values(o).reduce((a,b)=>a+b,0);say(c?'Você gastou '+brl(o[c]||0)+' com '+c+' em '+mlabel(sel)+' (fixos + variáveis).':'Em '+mlabel(sel)+' você gastou '+brl(tot)+' no total (fixos + variáveis).');return}
 if(/maior (despesa|gasto)/.test(n)){const l=txs(sel).filter(x=>x.tipo==='variavel').map(x=>[x.desc,x.valor]).concat(fixosDe(sel).map(f=>[f.nome,f.valor])).sort((a,b)=>b[1]-a[1])[0];say(l?'Sua maior despesa do mês: “'+l[0]+'” — '+brl(l[1])+'.':'Sem despesas neste mês.');return}
 if(!v){say('Não encontrei um valor 🤔 Tente: “Recebi 4500 de salário”, “Adicionar gasto fixo: Aluguel 1500 todo dia 10”, “Guardei 500 na reserva” ou “Posso gastar 300 reais hoje?”.');return}
 if(/\b(guardei|guardar|coloquei|aportei|depositei|separei|poupei)\b/.test(n)){
  const meta=(/reserva|emergencia/.test(n)||nameMatch(S.metas[0],n))?S.metas[0]:S.metas.slice(1).find(x=>nameMatch(x,n));
  if(!meta){say('Em qual meta? Disponíveis: '+S.metas[0].nome+S.metas.slice(1).map(x=>', '+x.nome).join('')+'. Ou crie: “criar meta Viagem 5000 até 12/2027”.');return}
  const o=addTx({tipo:'aporte',valor:v,cat:meta.nome,desc:'Aporte: '+meta.nome,data:getDate(n),metaId:meta.id}),a=atual(meta,sel),fx=calc(sel).fixT;
  let ins=meta.id==='reserva'?'🛟 Reserva em '+brl(a)+(fx?' — cobre '+fm(a/fx)+' meses dos fixos.':'.'):'🎯 '+meta.nome+': '+brl(a)+' de '+brl(meta.alvo)+' ('+Math.round(a/meta.alvo*100)+'%).';
  say('Guardado! Esse dinheiro fica guardado e não mexe no Saldo Livre nem na receita disponível; só muda quando você alterar.\n'+ins+'\nSaldo livre agora: '+brl(calc(sel).livre),{k:'aporte',o});return;
 }
 if(/\b(fixo|fixa|todo mes|todo dia|mensal|recorrente)\b/.test(n)){
  const dm=n.match(/\bdia\s+(\d{1,2})\b/),nome=cap(text.replace(/adicionar\s+gasto\s+fixo\s*:?|gasto\s+fixo\s*:?/gi,'').replace(/todo\s+(dia\s+\d+|m[eê]s)/gi,'').replace(/\b(fixo|fixa|mensal|recorrente)\b/gi,'').replace(/\bdia\s+\d+/gi,'').replace(/(r\$\s*)?\d[\d.,]*\s*(reais|mil|k)?/gi,'').replace(/[:,\-]/g,' ').replace(/\s+/g,' ').trim())||'Gasto fixo';
  const ex=S.gastosFixos.find(x=>norm(x.nome)===norm(nome)&&(!x.fim||x.fim>=sel)),f=ex||{id:uid(),nome,valor:v,dia:10,cat:findCat(n)||'Outros',inicio:sel};if(ex){ex.valor=v;if(dm)ex.dia=Math.min(31,+dm[1])}else{if(dm)f.dia=Math.min(31,+dm[1]);S.gastosFixos.push(f)}tab='fixos';
  const c=calc(sel);say('📌 Fixo cadastrado e replicado para os meses seguintes. Em '+mlabel(sel)+' ele nasce como Pendente (vence dia '+f.dia+').\nFixos agora: '+brl(c.fixT)+(c.rec?' = '+Math.round(c.fixT/c.rec*100)+'% da renda.':'.'),{k:'fixo',o:f});return;
 }
 const data=getDate(n);
 if(/\b(recebi|ganhei|salario|entrou|rendimento|freela|freelance|vendi|reembolso|bonus|13o)\b/.test(n)){
  const o=addTx({tipo:'receita',valor:v,cat:/salario/.test(n)?'Salário':'Outras receitas',desc:cleanDesc(text),data});tab='geral';const c=calc(sel);
  say('Receita anotada! 🎉 Total do mês: '+brl(c.rec)+'.\n'+tip(c),{k:'receita',o});return;
 }
 const pay=/credito|cartao/.test(n)?'Crédito':/debito/.test(n)?'Débito':/\bpix\b/.test(n)?'Pix':/dinheiro/.test(n)?'Dinheiro':null;
 const o=addTx({tipo:'variavel',valor:v,cat:findCat(n)||'Outros',desc:cleanDesc(text),data,pay,div:parseDiv(text)}),c=calc(sel),disp=c.rec-c.fixT;
 tab='geral';askVar(o);say('Anotado! ✍️\n'+(c.rec?'Variáveis: '+brl(c.vari)+' ('+Math.round(c.vari/Math.max(1,disp)*100)+'% do que sobra depois dos fixos). Saldo livre: '+brl(c.livre)+'.':'Cadastre sua receita para eu acompanhar seu saldo livre.'),{k:'variavel',o});
}
function send(text){text=text.trim();if(!text)return;S.chat.push({r:'u',t:text});handle(text);save();renderAll()}

/* ---- render ---- */
const existe=id=>S.gastosFixos.some(f=>f.id===id)||Object.values(S.transacoesMensais).some(a=>a.some(x=>x.id===id));
function remover(id){S.gastosFixos=S.gastosFixos.filter(f=>f.id!==id);for(const k in S.transacoesMensais)S.transacoesMensais[k]=S.transacoesMensais[k].filter(x=>x.id!==id);S.metas=S.metas.filter(m=>m.id!==id||m.id==='reserva')}
function cardHtml(c){
 const[ic,lb,sg]=CARD[c.k],o=findAny(c.o.id);if(!o)return'<div class="tc meta">Lançamento removido.</div>';
 const val=o.valor,sub=c.k==='fixo'?'Todo dia '+o.dia+' · '+o.cat:o.data.slice(8)+'/'+o.data.slice(5,7)+' · '+o.cat+(o.pay?' · '+o.pay:'');
 return'<div class="tc"><div class="r"><div><b>'+ic+' '+lb+'</b><div class="meta">'+esc(o.desc||o.nome)+'</div></div><div class="v '+(c.k==='receita'?'inc':c.k==='aporte'?'':'exp')+'">'+sg+' '+brl(val)+'</div></div><div class="meta">'+sub+'</div><div class="acts"><button data-act="ed" data-id="'+o.id+'">✏️ Editar</button> <button data-act="del" data-id="'+o.id+'">🗑️ Excluir</button></div></div>';
}
function renderChat(){
 if(!S.chat.length)say('Oi! Eu sou o Fin 👋 Conte seus ganhos e gastos do jeito que falar. Fixos que você cadastrar se repetem todo mês, e eu te aviso o que está pendente.');
 $('#msgs').innerHTML=S.chat.map(m=>m.r==='u'?'<div class="b u">'+esc(m.t)+'</div>':'<div class="b a">'+esc(m.t)+'</div>'+(m.c?cardHtml(m.c):'')).join('');
 const e=$('#msgs');e.scrollTop=e.scrollHeight;
}
function mk(id,cfg){
 if(typeof Chart==='undefined'||!$(id))return;if(charts[id])charts[id].destroy();
 const cs=getComputedStyle(document.documentElement);Chart.defaults.color=cs.getPropertyValue('--mut').trim();Chart.defaults.borderColor=cs.getPropertyValue('--bd').trim();
 cfg.options=Object.assign({responsive:true,maintainAspectRatio:false,animation:false},cfg.options||{});charts[id]=new Chart($(id),cfg);
}
const kp=(k,l,v,s,c)=>'<div class="card kpi" style="margin:0"><small>'+esc(L(k,l))+' <button class="x" style="font-size:11px" data-act="ed" data-k="label" data-id="'+k+'" data-d="'+l+'">✏️</button></small><div class="'+(c||'')+'">'+v+'</div>'+(s?'<small>'+s+'</small>':'')+'</div>';
const pb=(l,p,ok)=>'<div class="r" style="font-size:13px"><span>'+l+'</span><b>'+p+'%</b></div><div class="bar"><i style="width:'+Math.min(100,Math.max(0,p))+'%;background:'+(ok?'var(--pri)':'var(--bad)')+'"></i></div>';
function renderDash(){
 document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tb===tab));
 const c=calc(sel),fx=fixosDe(sel),cm=cur(),td=new Date().getDate();let h='';
 if(tab==='geral'){
  const pc=k=>c.rec?Math.round(k/c.rec*100):0,tl=txs(sel).slice().sort((a,b)=>a.data<b.data?1:-1);
  h='<div class="kpis">'+kp('rec','Receita mensal',brl(c.rec),'','inc')+kp('conta','Disponível na receita',brl(c.conta),'Receita − débitos confirmados <button class="pill" data-act="card">💳 Cartão por pessoa ›</button>',c.conta<0?'exp':'inc')+kp('fix','Fixos comprometidos',brl(c.fixT),'Pago '+brl(c.fixPago)+' · falta '+brl(c.fixPend))+kp('var','Gastos variáveis',brl(c.vari),'Dia a dia','exp')+kp('livre','Saldo livre',brl(c.livre),'Receitas − fixos − variáveis',c.livre<0?'exp':'inc')+kp('patr','Patrimônio guardado',brl(patr(sel)),'Reserva + metas')+'</div>'
  +'<div class="grid2"><div class="card" style="margin:0"><h3>Proporção do mês</h3><div class="ch"><canvas id="c1"></canvas></div></div><div class="card" style="margin:0"><h3>'+esc(CC('c2').title||'Gastos por categoria')+' <button class="x" data-act="cc" data-id="c2">🎨</button></h3><div class="ch"><canvas id="c2"></canvas></div></div></div>'
  +'<div class="card" style="margin-top:10px"><h3>Termômetro 50-30-20</h3>'+pb('Fixos (ideal até 50%)',pc(c.fixT),pc(c.fixT)<=50)+pb('Variáveis (ideal até 30%)',pc(c.vari),pc(c.vari)<=30)+pb('Guardado (ideal 20%+)',pc(c.apo),pc(c.apo)>=20)+'<div class="meta">'+esc(tip(c))+'</div></div>'
  +'<div class="card"><h3>Lançamentos de '+mlabel(sel)+'</h3>'+(tl.length?tl.map(x=>'<div class="row"><div>'+x.data.slice(8)+'/'+x.data.slice(5,7)+' · '+esc(x.desc)+'<div class="meta">'+x.cat+'</div></div><div><b class="'+(x.tipo==='receita'?'inc':x.tipo==='variavel'?'exp':'')+'">'+(x.tipo==='receita'?'+':x.tipo==='variavel'?'−':'→')+brl(x.tipo==='variavel'?meu(x):x.valor)+'</b> <button class="x" data-act="ed" data-id="'+x.id+'">✏️</button><button class="x" data-act="del" data-id="'+x.id+'">×</button></div></div>').join(''):'<div class="meta">Nada por aqui ainda.</div>')+'</div>';
 }else if(tab==='vars'){h=varsHtml()}else if(tab==='cartao'){h=cartaoHtml()}else if(tab==='tut'){h=tutHtml()}else if(tab==='fixos'){
  h='<div class="card"><h3>Gastos fixos — '+mlabel(sel)+'</h3><div class="meta" style="margin-bottom:6px">Total '+brl(c.fixT)+' · pago '+brl(c.fixPago)+' · falta '+brl(c.fixPend)+'</div>'+(fx.length?fx.sort((a,b)=>a.dia-b.dia).map(f=>{const p=isPago(sel,f.id),late=!p&&(sel<cm||(sel===cm&&f.dia<td));return'<div class="row"><div><b>'+esc(f.nome)+'</b><div class="meta">dia '+f.dia+' · '+f.cat+' · '+brl(f.valor)+'</div></div><div><button class="pill '+(p?'ok':late?'late':'pend')+'" data-act="pay" data-id="'+f.id+'">'+(p?'✓ Pago':late?'🔴 Vencido':'⏳ Pendente')+'</button>'+(p?'<button class="pill'+(isDeb(sel,f.id)?' ok':'')+'" data-act="deb" data-id="'+f.id+'">'+(isDeb(sel,f.id)?'💸 debitado':'não debitado')+'</button>':'')+' <button class="x" data-act="ed" data-id="'+f.id+'">✏️</button><button class="x" title="Remover a partir deste mês" data-act="stop" data-id="'+f.id+'">×</button></div></div>'}).join(''):'<div class="meta">Nenhum fixo neste mês.</div>')
  +'<div class="f"><input id="fN" placeholder="Nome (ex.: Aluguel)"><input id="fV" type="number" placeholder="Valor R$"><input id="fD" type="number" min="1" max="31" placeholder="Dia"><button id="fAdd" type="button">Adicionar</button></div><div class="meta">Fixos se replicam automaticamente nos meses seguintes; cada mês tem sua própria baixa.</div></div>';
 }else{
  const r=S.metas[0],ra=atual(r,sel),cov=c.fixT?ra/c.fixT:0;
  h='<div class="card"><h3>🛟 '+esc(r.nome)+' <button class="x" data-act="ed" data-id="reserva">✏️</button></h3><div class="v">'+brl(ra)+'</div><div class="meta">Custo de vida fixo: '+brl(c.fixT)+'/mês</div><div class="bar"><i style="width:'+Math.min(100,cov/6*100)+'%;background:var(--pri)"></i></div><div>'+(c.fixT?'Sua reserva cobre <b>'+fm(cov)+' meses</b> dos gastos fixos (ideal: 6).':'Cadastre fixos para calcular a cobertura.')+'</div>'+metaBlock(r,sel)+'</div>'
  +'<div class="card"><h3>🎯 Metas</h3>'+(S.metas.length>1?S.metas.slice(1).map(m=>{const a=atual(m,sel),p=m.alvo?Math.round(a/m.alvo*100):0,f=Math.max(0,m.alvo-a),d=mdiff(cur(),m.prazo||cur());return'<div style="margin-bottom:10px"><div class="r"><b>'+esc(m.nome)+'</b><span><span class="meta">'+brl(a)+' / '+brl(m.alvo)+'</span> <button class="x" data-act="ed" data-id="'+m.id+'">✏️</button><button class="x" data-act="del" data-id="'+m.id+'">×</button></span></div><div class="bar"><i style="width:'+Math.min(100,p)+'%;background:var(--pri)"></i></div><div class="meta">'+p+'% · prazo '+mlabel(m.prazo)+' · '+(!m.alvo?'defina o valor alvo (✏️)':f<=0?'🎉 atingida!':d<0?'prazo vencido':'guardar '+brl(f/Math.max(1,d))+'/mês')+'</div></div>'}).join(''):'<div class="meta">Sem metas. Crie abaixo ou no chat.</div>')
  +'<div class="f"><input id="gN" placeholder="Nome da meta"><input id="gV" type="number" placeholder="Valor alvo"><input id="gP" type="month"><button id="gAdd" type="button">Criar</button></div></div>'
  +'<div class="card"><h3>'+esc(CC('c3').title||'Progresso (% do alvo)')+' <button class="x" data-act="cc" data-id="c3">🎨</button></h3><div class="ch"><canvas id="c3"></canvas></div></div>';
 }
 $('#dash').innerHTML=h;
 if(tab==='geral'){
  mk('#c1',{type:'doughnut',data:{labels:['Fixos','Variáveis',L('patr','Guardado'),'Saldo livre'],datasets:[{data:[c.fixT,c.vari,c.apo,Math.max(0,c.livre)],backgroundColor:['#3b82f6','#f59e0b','#8b5cf6','#10b981'],borderWidth:0}]},options:{cutout:'62%',plugins:{legend:{position:'right',labels:{boxWidth:10}}}}});
  const o=catGastos(sel),ks=Object.keys(o).sort((a,b)=>o[b]-o[a]);
  mk('#c2',{type:'bar',data:barData('c2',ks.map(k=>[k,k]),ks.map(k=>o[k])),options:{onClick:()=>openChartCfg('c2'),plugins:{legend:{display:false}}}});
 }else if(tab==='vars'){const vs={credito:0,debito:0,outros:0};txs(sel).filter(x=>x.tipo==='variavel').forEach(x=>vs[boxOf(x)]+=meu(x));mk('#c4',{type:'bar',data:barData('c4',chartKeys('c4'),['credito','debito','outros'].map(k=>vs[k])),options:{onClick:()=>openChartCfg('c4'),plugins:{legend:{display:false}}}});
 }else if(tab==='metas'){
  mk('#c3',{type:'bar',data:barData('c3',S.metas.map(m=>[m.nome,m.nome]),S.metas.map(m=>{const al=alvoDe(m,sel);return al?Math.round(atual(m,sel)/al*100):0})),options:{indexAxis:'y',onClick:()=>openChartCfg('c3'),scales:{x:{min:0,max:100}},plugins:{legend:{display:false}}}});
 }
}
/* ---- débito da receita, cartões e gráficos ---- */
const PR=[];let RM=null;
function syncPR(){if(!S.pessoas)S.pessoas=[{n:'Flavio',t:1},{n:'Aline',t:1}];PR.length=0;S.pessoas.filter(p=>p.t).forEach(p=>PR.push(p.n))}
function addPessoas(div){S.pessoas=S.pessoas||[];(div||[]).forEach(d=>{if(!S.pessoas.some(p=>p.n===d.n))S.pessoas.push({n:d.n,t:PR.includes(d.n)?1:0})})}
function metaBlock(m,ym){
 const a=atual(m,ym),al=alvoDe(m,ym),p=al?Math.round(a/al*100):0,f=Math.max(0,al-a),d=m.prazo?mdiff(cur(),m.prazo):null,auto=m.id==='reserva'&&!(m.alvo>0);
 return '<div style="margin-top:12px"><div class="r"><b>🎯 Meta da reserva</b><span class="meta">'+brl(a)+' / '+brl(al)+(auto?' (6 meses de fixos)':'')+'</span></div><div class="bar"><i style="width:'+Math.min(100,p)+'%;background:var(--pri)"></i></div><div class="meta">'+p+'% · '+(!al?'defina o valor alvo (✏️)':f<=0?'🎉 meta atingida!':d===null?'defina o prazo (✏️) para eu calcular quanto guardar por mês':d<0?'prazo vencido ('+mlabel(m.prazo)+'): faltam '+brl(f):'prazo '+mlabel(m.prazo)+' · guardar <b>'+brl(f/Math.max(1,d))+'/mês</b> ('+Math.max(1,d)+' mês(es)) · faltam '+brl(f))+'</div></div>';
}
function tutHtml(){
 const ex=t=>'<button class="pill" data-q="'+t+'">'+t+'</button> ';
 const sec=(ti,b,o)=>'<details'+(o?' open':'')+'><summary>'+ti+'</summary><div class="meta" style="font-size:13px;line-height:1.7;margin-top:6px">'+b+'</div></details>';
 return '<div class="card"><h3>❓ Como usar o Fin ao máximo</h3><div class="meta">Toque nos exemplos para colocá-los no campo do chat.</div>'
 +sec('🚀 1. Primeiros passos','O app começa <b>zerado</b>. Ordem sugerida: (1) lance sua receita do mês; (2) cadastre os gastos fixos; (3) lance os gastos do dia a dia; (4) defina a meta da reserva e suas metas. Use ‹ › no topo para trocar de mês. <b>Carregar exemplo</b> mostra tudo preenchido e <b>Zerar tudo</b> limpa de novo. Os dados ficam salvos no seu navegador.',1)
 +sec('💬 2. Falando com o Fin','Escreva do jeito que falaria:<br>'+ex('Recebi 4500 de salário')+ex('Entrou 300 de freela')+ex('Gastei 45,90 no almoço no débito')+ex('Uber 22 reais')+ex('Adicionar gasto fixo: Aluguel 1500 todo dia 10')+ex('Paguei o aluguel')+ex('Guardei 500 na reserva')+'<br>Aceita 1.200,50, R$ 400, 2k e mil. Datas: hoje, ontem, dia 15, 15/11. Cada lançamento volta como um card com <b>Editar</b> e <b>Excluir</b>. Se existir um fixo com o mesmo nome, ele é atualizado em vez de duplicado.',1)
 +sec('🔎 3. Perguntas','Pergunte e eu calculo com os seus dados:<br>'+ex('Posso gastar 300 reais hoje?')+ex('Resumo do Mês')+ex('Quanto gastei com comida?')+ex('Qual minha maior despesa?')+ex('O que falta pagar?')+ex('Qual meu saldo livre?')+ex('Quantos meses a reserva cobre?')+ex('Quanto por dia para a fatura?'))
 +sec('📌 4. Gastos fixos','Cadastrados uma vez, valem para todos os meses seguintes. Em cada mês nascem <b>Pendentes</b>: clique em Pendente (ou diga “paguei o aluguel”) para dar baixa. Ao dar baixa eu pergunto se devo <b>debitar da receita</b>. O × remove o fixo daquele mês em diante, sem apagar o histórico.')
 +sec('🧾 5. Gastos variáveis e subcaixinhas','Na aba <b>Gastos Variáveis</b> os gastos caem em <b>Cartão de Crédito</b>, <b>Cartão de Débito</b> e <b>Dinheiro / Pix / Outros</b> conforme a forma de pagamento. Renomeie cada subcaixinha pelo ✏️. Fora do crédito, eu pergunto se devo debitar da receita; dá para trocar depois no botão debitado / não debitado.')
 +sec('💳 6. Cartão de crédito por pessoa','No card <b>Disponível na receita</b>, toque em “Cartão por pessoa”. Divida uma compra no chat (<i>Gastei 300 no crédito, 100 da Aline</i>) ou use Flavio:100; Aline:50; Maria:30 no formulário e no ✏️. O que não for atribuído vai para o primeiro titular. Para cada pessoa escolha <b>Debitar da receita</b> (eu pergunto antes) ou <b>Pago com valor de fora</b>. <b>Titulares</b> entram nos seus gastos; <b>terceiros</b> não. Adicione pessoas, alterne titular/terceiro (⇄) ou remova (✕, duas vezes) no fim da tela. Ali também está quanto separar <b>por dia</b> em dinheiro para pagar a fatura: informe o dia de vencimento (do mês seguinte) e quanto já separou.')
 +sec('🛟 7. Reserva e metas','Na aba <b>Reservas/Metas</b>, a reserva mostra quantos meses dos gastos fixos ela cobre e tem <b>meta com prazo</b>: eu calculo quanto guardar por mês. Defina pelo ✏️ ou no chat: '+ex('meta da reserva 15000 até 12/2027')+ex('criar meta Viagem 5000 até 12/2027')+ex('Coloquei 200 na meta Viagem')+'<br>Dinheiro guardado <b>não mexe</b> no Saldo Livre nem no Disponível na receita: só muda quando você lança um aporte ou edita o valor.')
 +sec('📊 8. Cards e gráficos','<b>Saldo livre</b> = receitas − fixos − variáveis (projeção do mês). <b>Disponível na receita</b> = receita − só os débitos que você confirmou. Renomeie qualquer card pelo ✏️. Nos gráficos de colunas, toque no 🎨 ou na própria coluna para mudar título, nomes e cores.')
 +sec('✏️ 9. Editar tudo direto','Todo valor, nome, data, categoria e vencimento tem um ✏️: lançamentos, fixos, caixinhas, metas e a reserva (incluindo o saldo inicial).')
 +sec('💾 10. Backup e dicas','<b>Backup</b> mostra um JSON para copiar; para restaurar, cole e clique em Importar. Como os dados ficam só neste navegador, faça backup de vez em quando. Dica: lance os gastos no mesmo dia e use as perguntas do chat para decidir antes de comprar.')
 +'</div>';
}
const canon=n=>{const k=norm(String(n).trim()),p=(S.pessoas||[]).find(p=>norm(p.n)===k);return p?p.n:String(n).trim()};
function partes(x){const o={};let s=0;(x.div||[]).forEach(d=>{o[d.n]=(o[d.n]||0)+d.v;s+=d.v});const r=x.valor-s;const t0=PR[0]||'Titular';if(r>0)o[t0]=(o[t0]||0)+r;return o}
const meu=x=>{const p=partes(x);return Math.min(x.valor,PR.reduce((s,n)=>s+(p[n]||0),0))};
const cget=ym=>(S.cartao&&S.cartao[ym])||{modo:{},sep:0};
const setModo=(ym,n,m)=>{S.cartao=S.cartao||{};const c=S.cartao[ym]=S.cartao[ym]||{modo:{},sep:0};c.modo[n]=m};
function cartaoPessoas(ym){const o={};(S.pessoas||[]).forEach(p=>o[p.n]={tot:0,it:[]});txs(ym).filter(x=>x.tipo==='variavel'&&boxOf(x)==='credito').forEach(x=>{const p=partes(x);for(const n in p){const e=o[n]=o[n]||{tot:0,it:[]};e.tot+=p[n];e.it.push(x.desc+' '+brl(p[n]))}});return o}
const cardDeb=ym=>{const ps=cartaoPessoas(ym),cf=cget(ym);return Object.keys(ps).filter(n=>cf.modo[n]==='receita').reduce((s,n)=>s+ps[n].tot,0)};
function faturaInfo(ym){
 const ps=cartaoPessoas(ym),cf=cget(ym),venc=S.cartaoVenc||10,nomes=Object.keys(ps);
 const total=nomes.reduce((s,n)=>s+ps[n].tot,0),fora=nomes.filter(n=>cf.modo[n]==='fora'||(!PR.includes(n)&&!cf.modo[n])).reduce((s,n)=>s+ps[n].tot,0),deb=nomes.filter(n=>cf.modo[n]==='receita').reduce((s,n)=>s+ps[n].tot,0);
 const aPagar=total-fora,sep=cf.sep||0,falta=Math.max(0,aPagar-sep),[y,m]=ym.split('-').map(Number),due=new Date(y,m,venc),t0=new Date();t0.setHours(0,0,0,0);
 const dias=Math.ceil((due-t0)/864e5),ds=due.toLocaleDateString('pt-BR');
 const msg=total>0?'💳 Fatura do crédito de '+mlabel(ym)+': '+brl(total)+(fora?', sendo '+brl(fora)+' pago de fora':'')+'. Falta separar '+brl(falta)+' em dinheiro. '+(dias>0?'Vence em '+ds+' ('+dias+' dias): separe '+brl(falta/dias)+' por dia.':'O vencimento ('+ds+') já passou: pague '+brl(falta)+'.'):'Ainda não há gastos no crédito em '+mlabel(ym)+'.';
 return{ps,cf,nomes,total,fora,deb,aPagar,sep,falta,dias,due,ds,venc,msg};
}
function askCard(o,ym){ym=ym||o.data.slice(0,7);const ps=cartaoPessoas(ym),pt=partes(o),pr=PR.filter(n=>pt[n]>0&&!cget(ym).modo[n]);if(!pr.length)return;const n=pr[0];askDebit('Cartão de crédito de '+n+' em '+mlabel(ym)+' (se não debitar, fica como pago com valor de fora)',ps[n].tot,d=>{setModo(ym,n,d?'receita':'fora');askCard(o,ym)})}
function cartaoHtml(){
 const r=faturaInfo(sel);
 let h='<div class="card"><div class="r"><h3 style="margin:0">💳 Cartão de crédito por pessoa — '+mlabel(sel)+'</h3><button class="pill" data-tb="geral">← Voltar</button></div><div class="meta" style="margin-top:6px">Fatura do mês: <b>'+brl(r.total)+'</b> · debitado da receita '+brl(r.deb)+' · pago de fora '+brl(r.fora)+'</div></div>';
 r.nomes.filter(n=>(S.pessoas||[]).some(p=>p.n===n)||r.ps[n].tot>0).forEach(n=>{
  const p=r.ps[n],md=r.cf.modo[n],pr=PR.includes(n),dia=p.tot>0&&r.dias>0&&(md==='receita'||(!md&&pr));
  h+='<div class="card"><div class="r"><div><b>'+esc(n)+'</b>'+' <span class="meta">'+(pr?'titular':'terceiro')+'</span> <button class="x" style="font-size:12px" title="Alternar titular/terceiro" data-act="ptog" data-n="'+esc(n)+'">⇄</button><button class="x" style="font-size:12px" title="Remover pessoa" data-act="prm" data-n="'+esc(n)+'">'+(RM===n?'Confirmar?':'✕')+'</button>'+'<div class="meta">'+(p.it.length?esc(p.it.join(' · ')):'Sem gastos no crédito')+'</div></div><div class="v exp">'+brl(p.tot)+'</div></div>'
  +'<div class="acts"><button class="pill'+(md==='receita'?' ok':'')+'" data-act="cm" data-n="'+esc(n)+'" data-m="receita">💸 Debitar da receita</button> <button class="pill'+(md==='fora'?' ok':'')+'" data-act="cm" data-n="'+esc(n)+'" data-m="fora">🏦 Pago com valor de fora</button></div>'
  +'<div class="meta">'+(md==='receita'?'Descontado da receita mensal.':md==='fora'?'Pago de fora: não mexe na receita.':pr?'⚠️ Sem decisão: escolha se debita da receita.':'Sem decisão: tratado como pago de fora.')+(dia?' · ≈ '+brl(p.tot/r.dias)+' por dia até o vencimento':'')+'</div></div>';
 });
 h+='<div class="card"><h3>💵 Fatura em dinheiro: quanto por dia</h3><div class="row"><span>A pagar com a receita (fatura − pago de fora)</span><b>'+brl(r.aPagar)+'</b></div><div class="row"><span>Já separado</span><b>'+brl(r.sep)+'</b></div><div class="row"><span>Falta separar</span><b>'+brl(r.falta)+'</b></div>'
  +(r.dias>0?'<div class="row"><span>Vence em '+r.ds+' ('+r.dias+' dia'+(r.dias==1?'':'s')+')</span><b class="inc">'+brl(r.falta/r.dias)+' por dia</b></div>':'<div class="row"><span>Vencimento ('+r.ds+') já passou</span><b class="exp">pague '+brl(r.falta)+'</b></div>')
  +'<div class="f"><label class="meta" style="flex:1">Vencimento (dia do mês seguinte)<input id="cVenc" type="number" min="1" max="31" value="'+r.venc+'" style="width:100%"></label><label class="meta" style="flex:1">Já separado (R$)<input id="cSep" type="number" step="0.01" value="'+r.sep+'" style="width:100%"></label><button id="cSave" type="button">Salvar</button></div></div>';
 h+='<div class="card"><h3>👥 Pessoas do cartão</h3><div class="f"><input id="pN" placeholder="Nome da pessoa"><select id="pT"><option value="1">Titular (entra nos meus gastos)</option><option value="0">Terceiro (não entra)</option></select><button id="pAdd" type="button">Adicionar</button></div><div class="meta">Use ⇄ para alternar titular/terceiro e ✕ (clique duas vezes) para remover. Compras já lançadas continuam no histórico.</div></div>';
 return h;
}
const boxOf=x=>{const p=norm(x.pay||'');return/credito/.test(p)?'credito':/debito/.test(p)?'debito':'outros'};
const BOX=[['credito','💳','Cartão de Crédito'],['debito','🏧','Cartão de Débito'],['outros','💵','Dinheiro / Pix / Outros']];
const isDeb=(ym,id)=>!!(S.debitos&&S.debitos[ym]&&S.debitos[ym][id]);
const setDeb=(ym,id,v)=>{S.debitos=S.debitos||{};(S.debitos[ym]=S.debitos[ym]||{})[id]=v?1:0};
let CF=null;
function askDebit(label,val,cb){if(!(val>0)){cb(false);return}CF=cb;$('#cT').textContent='Debitar da receita mensal?';$('#cM').textContent='“'+label+'”: '+brl(val)+'. Quer descontar esse valor da receita de '+mlabel(sel)+'?';$('#cf').style.display='flex'}
const cfDone=v=>{$('#cf').style.display='none';const f=CF;CF=null;if(f)f(v);save();renderAll()};
$('#cY').onclick=()=>cfDone(true);$('#cN').onclick=()=>cfDone(false);
const askFix=f=>{const ym=sel;askDebit(f.nome,f.valor,d=>setDeb(ym,f.id,d))};
const askVar=o=>{if(boxOf(o)==='credito')askCard(o);else askDebit(o.desc,meu(o),d=>{o.deb=d})};
function parseDiv(t){const r=[],re=/(\d[\d.,]*)\s*(?:reais\s*)?(?:da|do|pra|para)\s+([A-ZÀ-Ú][A-Za-zÀ-ú]+)/g;let m;while(m=re.exec(t)){const v=toNum(m[1]);if(v>0)r.push({n:canon(m[2]),v,p:false})}return r}
function parseDivStr(s,old){return String(s||'').split(/[;\n]/).map(p=>p.split(':')).filter(a=>a.length>=2&&a[0].trim()).map(a=>{const n=canon(a[0]),v=toNum(a[1].replace(/[^\d.,]/g,'')||'0'),o=(old||[]).find(d=>d.n===n);return{n,v,p:o?o.p:false}}).filter(d=>d.v>0)}
const CC=id=>(S.chartCfg=S.chartCfg||{})[id]||{};
function barData(id,pairs,vals){const c=CC(id),b=c.bars||{};return{labels:pairs.map(p=>(b[p[0]]&&b[p[0]].name)||p[1]),datasets:[{data:vals,backgroundColor:pairs.map(p=>(b[p[0]]&&b[p[0]].color)||c.color||'#10b981'),borderRadius:5}]}}
function chartKeys(id){if(id==='c2'){const o=catGastos(sel);return Object.keys(o).sort((a,b)=>o[b]-o[a]).map(k=>[k,k])}if(id==='c3')return S.metas.map(m=>[m.nome,m.nome]);return BOX.map(b=>[b[0],L('cx_'+b[0],b[2])])}
function openChartCfg(id){
 const c=CC(id),b=c.bars||{},def=c.color||'#10b981',f=[['title','Título do gráfico (vazio = padrão)','text',c.title||''],['color','Cor padrão de todas as colunas','color',def]];
 chartKeys(id).forEach(p=>{const bb=b[p[0]]||{};f.push(['n:'+p[0],'Nome da coluna','text',bb.name||p[1]],['c:'+p[0],'Cor de “'+p[1]+'”','color',bb.color||def])});
 EDIT={kind:'chart',id};$('#eT').textContent='Personalizar gráfico';
 $('#eF').innerHTML=f.map(x=>'<label>'+x[1]+'<input data-f="'+esc(x[0])+'" data-o="'+esc(x[3])+'" type="'+x[2]+'" value="'+esc(x[3])+'"></label>').join('');
 $('#ed').style.display='flex';
}
function varsHtml(){
 const t=txs(sel).filter(x=>x.tipo==='variavel').sort((a,b)=>a.data<b.data?1:-1),terc={};
 t.forEach(x=>(x.div||[]).forEach(d=>{if(!d.p&&!PR.includes(d.n))terc[d.n]=(terc[d.n]||0)+d.v}));
 let h='<div class="card"><h3>Novo gasto variável</h3><div class="f"><input id="vD" placeholder="Descrição"><input id="vV" type="number" step="0.01" placeholder="Valor total R$"></div><div class="f"><select id="vP"><option>Crédito</option><option>Débito</option><option>Pix</option><option>Dinheiro</option></select><input id="vS" placeholder="Divisão: Flavio:100; Aline:50; Maria:30"><button id="vAdd" type="button">Adicionar</button></div><div class="meta">Flavio e Aline são os titulares: o que não for atribuído vai para o Flavio. A parte de outras pessoas não entra nos seus gastos nem mexe na receita.</div></div>';
 BOX.forEach(bx=>{
  const k=bx[0],l=t.filter(x=>boxOf(x)===k),all=l.reduce((s,x)=>s+x.valor,0),mine=l.reduce((s,x)=>s+meu(x),0);
  h+='<div class="card"><h3>'+bx[1]+' '+esc(L('cx_'+k,bx[2]))+' <button class="x" data-act="ed" data-k="label" data-id="cx_'+k+'" data-d="'+bx[2]+'">✏️</button></h3><div class="meta">Total '+brl(all)+' · sua parte '+brl(mine)+(all>mine?' · de outras pessoas '+brl(all-mine):'')+'</div>'
  +(l.length?l.map(x=>'<div class="row"><div>'+x.data.slice(8)+'/'+x.data.slice(5,7)+' · '+esc(x.desc)+'<div class="meta">'+esc(x.cat)+' · total '+brl(x.valor)+(x.div&&x.div.length?' · sua parte '+brl(meu(x)):'')+'</div>'+(x.div||[]).map((d,i)=>'<button class="pill '+(PR.includes(d.n)?'':d.p?'ok':'pend')+'" '+(PR.includes(d.n)?'':'data-act="dpay"')+' data-id="'+x.id+'" data-i="'+i+'">'+esc(d.n)+' '+brl(d.v)+(d.p?' ✓ pago':'')+'</button> ').join('')+'</div><div><b class="exp">'+brl(meu(x))+'</b> '+(k==='credito'?'':'<button class="pill'+(x.deb?' ok':'')+'" title="Debitado da receita?" data-act="vdeb" data-id="'+x.id+'">'+(x.deb?'💸 debitado':'não debitado')+'</button>')+'<button class="x" data-act="ed" data-id="'+x.id+'">✏️</button><button class="x" data-act="del" data-id="'+x.id+'">×</button></div></div>').join(''):'<div class="meta">Sem gastos aqui.</div>')
  +(k==='credito'?'<div class="meta" style="margin-top:8px"><b>Quem deve (não afeta sua receita):</b> '+(Object.keys(terc).length?Object.keys(terc).map(n=>esc(n)+' '+brl(terc[n])).join(' · '):'ninguém')+'</div>':'')+'</div>';
 });
 return h+'<div class="card"><h3>'+esc(CC('c4').title||'Gastos por caixinha (sua parte)')+' <button class="x" data-act="cc" data-id="c4">🎨</button></h3><div class="ch"><canvas id="c4"></canvas></div></div>';
}
let dm=0;$('#bDemo').onclick=()=>{if(!dm){$('#bDemo').textContent='Confirmar?';dm=setTimeout(()=>{dm=0;$('#bDemo').textContent='Carregar exemplo'},3000);return}clearTimeout(dm);dm=0;$('#bDemo').textContent='Carregar exemplo';seedDemo();S.labels={};S.debitos={};S.chartCfg={};sel=cur();save();renderAll()};
/* ---- edição direta ---- */
const L=(k,d)=>(S.labels&&S.labels[k])||d;
let EDIT=null;
function findAny(id){return S.gastosFixos.find(f=>f.id===id)||S.metas.find(m=>m.id===id)||Object.values(S.transacoesMensais).flat().find(x=>x.id===id)}
function openEdit(kind,id,def){
 let t,f=[];const o=kind==='label'?null:findAny(id);
 if(kind==='label'){t='Renomear card';f=[['name','Nome do card (vazio = padrão)','text',L(id,def)]]}
 else if(o&&o.tipo){t='Editar lançamento';f=[['desc','Descrição','text',o.desc],['valor','Valor (R$)','number',o.valor],['cat','Categoria','text',o.cat],['data','Data','date',o.data]].concat(o.tipo==='variavel'?[['pay','Forma (Crédito, Débito, Pix, Dinheiro...)','text',o.pay||''],['divs','Divisão do valor (Flavio:100; Aline:50; Maria:30)','text',(o.div||[]).map(d=>d.n+':'+d.v).join('; ')]]:[])}
 else if(o&&o.dia!==undefined){t='Editar gasto fixo';f=[['nome','Nome','text',o.nome],['valor','Valor (R$)','number',o.valor],['dia','Dia do vencimento','number',o.dia],['cat','Categoria','text',o.cat]]}
 else if(o){t='Editar caixinha';f=[['nome','Nome da caixinha','text',o.nome]];f.push(['alvo',o.id==='reserva'?'Valor alvo (R$) — 0 = 6 meses de gastos fixos':'Valor alvo (R$)','number',o.alvo||0],['prazo','Prazo (mês)','month',o.prazo||'']);f.push(['ini','Saldo inicial / já guardado (R$)','number',o.ini||0])}
 else return;
 EDIT={kind,id};$('#eT').textContent=t;
 $('#eF').innerHTML=f.map(x=>'<label>'+x[1]+'<input data-f="'+x[0]+'" data-o="'+esc(x[3]==null?'':x[3])+'" type="'+x[2]+'" '+(x[2]==='number'?'step="0.01" ':'')+'value="'+esc(x[3]==null?'':x[3])+'"></label>').join('');
 $('#ed').style.display='flex';
}
$('#eNo').onclick=()=>$('#ed').style.display='none';
$('#eOk').onclick=()=>{
 if(!EDIT)return;const v={},og={};document.querySelectorAll('#eF input').forEach(i=>{v[i.dataset.f]=i.value;og[i.dataset.f]=i.dataset.o});const{kind,id}=EDIT;
 if(kind==='label'){S.labels=S.labels||{};if(v.name.trim())S.labels[id]=v.name.trim();else delete S.labels[id]}
 else if(kind==='chart'){const old=(S.chartCfg=S.chartCfg||{})[id]||{},c=S.chartCfg[id]={title:v.title.trim(),color:v.color,bars:{}};for(const k in v){if(k.slice(1,2)!==':')continue;const key=k.slice(2),ob=(old.bars||{})[key]||{},b=c.bars[key]=c.bars[key]||{};if(k[0]==='n')b.name=v[k].trim()!==og[k]?v[k].trim():(ob.name||'');else b.color=v[k]!==og[k]?v[k]:(v.color!==og.color?'':(ob.color||''))}}
 else{
  const o=findAny(id);if(!o)return;const oldK=o.data&&o.data.slice(0,7);if('divs' in v){o.div=parseDivStr(v.divs,o.div);addPessoas(o.div);syncPR();delete v.divs}if('pay' in v){o.pay=v.pay.trim()||null;delete v.pay}
  for(const k in v){
   if(['valor','dia','alvo','ini'].includes(k)){const n=parseFloat(String(v[k]).replace(',','.'));if(!isNaN(n)&&n>=0&&!((k==='valor'||k==='dia')&&n===0))o[k]=k==='dia'?Math.min(31,Math.round(n)):n}
   else if(v[k].trim())o[k]=v[k].trim();
  }
  if(o.tipo&&o.data&&o.data.slice(0,7)!==oldK){S.transacoesMensais[oldK]=S.transacoesMensais[oldK].filter(x=>x!==o);const nk=o.data.slice(0,7);(S.transacoesMensais[nk]=S.transacoesMensais[nk]||[]).push(o);sel=nk}
  if(S.metas.includes(o))for(const k in S.transacoesMensais)S.transacoesMensais[k].forEach(x=>{if(x.metaId===o.id){x.cat=o.nome;x.desc='Aporte: '+o.nome}});
 }
 $('#ed').style.display='none';save();renderAll();
};
function renderAll(){syncPR();$('#ml').textContent=cap(mlabel(sel));renderChat();renderDash()}

/* ---- eventos ---- */
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
 if(a==='ed'){openEdit(b.dataset.k||'item',id,b.dataset.d);return}if(a==='del'){remover(id)}else if(a==='pay'){const nv=!isPago(sel,id);setPago(sel,id,nv);if(nv){const f=S.gastosFixos.find(x=>x.id===id);if(f)askFix(f)}else setDeb(sel,id,0)}else if(a==='deb'){setDeb(sel,id,!isDeb(sel,id))}else if(a==='vdeb'){const x=findAny(id);if(x)x.deb=!x.deb}else if(a==='dpay'){const x=findAny(id),d=x&&x.div&&x.div[+b.dataset.i];if(d)d.p=!d.p}else if(a==='cc'){openChartCfg(id);return}else if(a==='card'){tab='cartao';renderDash();return}else if(a==='cm'){const n=b.dataset.n,ym=sel;if(b.dataset.m==='receita'){const tot=(cartaoPessoas(ym)[n]||{tot:0}).tot;askDebit('Cartão de crédito de '+n,tot,d=>setModo(ym,n,d?'receita':'fora'))}else setModo(ym,n,'fora')}
 else if(a==='stop'){const f=S.gastosFixos.find(x=>x.id===id);if(f){f.fim=addM(sel,-1);if(f.fim<f.inicio)S.gastosFixos=S.gastosFixos.filter(x=>x.id!==id)}}
 else if(b.id==='pAdd'){const nm=cap($('#pN').value.trim());if(!nm)return;S.pessoas=S.pessoas||[];if(!S.pessoas.some(p=>norm(p.n)===norm(nm)))S.pessoas.push({n:nm,t:+$('#pT').value});syncPR()}else if(a==='ptog'){const p=(S.pessoas||[]).find(x=>x.n===b.dataset.n);if(p)p.t=p.t?0:1;syncPR()}else if(a==='prm'){const n=b.dataset.n;if(RM===n){S.pessoas=(S.pessoas||[]).filter(p=>p.n!==n);RM=null;syncPR()}else{RM=n;setTimeout(()=>{RM=null;renderDash()},3000)}}else if(b.id==='cSave'){S.cartaoVenc=Math.min(31,Math.max(1,parseInt($('#cVenc').value)||10));S.cartao=S.cartao||{};const c=S.cartao[sel]=S.cartao[sel]||{modo:{},sep:0};c.sep=parseFloat($('#cSep').value)||0}else if(b.id==='vAdd'){const v=parseFloat($('#vV').value),d=$('#vD').value.trim();if(!d||!(v>0))return;const o=addTx({tipo:'variavel',valor:v,cat:findCat(norm(d))||'Outros',desc:cap(d),data:getDate(''),pay:$('#vP').value,div:parseDivStr($('#vS').value,[])});askVar(o)}else if(b.id==='fAdd'){const v=parseFloat($('#fV').value),nm=$('#fN').value.trim();if(!nm||!(v>0))return;{const dd=Math.min(31,parseInt($('#fD').value)||10),ex=S.gastosFixos.find(x=>norm(x.nome)===norm(nm)&&(!x.fim||x.fim>=sel));if(ex){ex.valor=v;ex.dia=dd}else S.gastosFixos.push({id:uid(),nome:cap(nm),valor:v,dia:dd,cat:findCat(norm(nm))||'Outros',inicio:sel})}}
 else if(b.id==='gAdd'){const v=parseFloat($('#gV').value),nm=$('#gN').value.trim();if(!nm||!(v>0))return;S.metas.push({id:uid(),nome:cap(nm),alvo:v,prazo:$('#gP').value||addM(cur(),12),ini:0})}
 else if(b.dataset.tb){tab=b.dataset.tb;renderDash();return}
 else if(b.dataset.t){document.body.dataset.tab=b.dataset.t;renderAll();return}
 else if(b.dataset.q!==undefined){const q=b.dataset.q;if(q==='Resumo do Mês')send(q);else{document.body.dataset.tab='chat';const i=$('#inp');i.value=q;i.focus()}return}
 else return;
 save();renderAll();
});
const go=()=>{const i=$('#inp'),v=i.value;i.value='';send(v)};
$('#sendBtn').onclick=go;$('#inp').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}});
$('#chips').innerHTML=[['+ Gasto Rápido','Gastei  no '],['+ Gasto Fixo','Adicionar gasto fixo: '],['+ Guardar Dinheiro','Guardei  na reserva'],['Resumo do Mês','Resumo do Mês'],['Posso gastar?','Posso gastar 300 reais hoje?']].map(x=>'<button data-q="'+x[1]+'">'+x[0]+'</button>').join('');
$('#pm').onclick=()=>{sel=addM(sel,-1);renderAll()};$('#nm').onclick=()=>{sel=addM(sel,1);renderAll()};
$('#bTheme').onclick=()=>{const r=document.documentElement;r.dataset.theme=getComputedStyle(r).colorScheme==='dark'?'light':'dark';renderDash()};
let rs=0;$('#bRs').onclick=()=>{if(!rs){$('#bRs').textContent='Confirmar?';rs=setTimeout(()=>{rs=0;$('#bRs').textContent='Zerar tudo'},3000);return}clearTimeout(rs);rs=0;$('#bRs').textContent='Zerar tudo';seed();sel=cur();save();renderAll();boot()};
const mo=document.getElementById('modal');
$('#bBk').onclick=()=>{$('#mT').textContent='Backup JSON — copie para salvar, ou cole um backup e clique em Importar';$('#mTa').value=JSON.stringify({gastosFixos:S.gastosFixos,pagos:S.pagos,transacoesMensais:S.transacoesMensais,metas:S.metas,labels:S.labels||{},debitos:S.debitos||{},chartCfg:S.chartCfg||{},cartao:S.cartao||{},cartaoVenc:S.cartaoVenc||10,pessoas:S.pessoas||[]},null,1);$('#mMsg').textContent='';mo.style.display='flex'};
$('#mClose').onclick=()=>mo.style.display='none';
$('#mCopy').onclick=()=>{const t=$('#mTa');t.select();try{navigator.clipboard.writeText(t.value)}catch(e){try{document.execCommand('copy')}catch(_){}}$('#mMsg').textContent='Copiado.'};
$('#mImp').onclick=()=>{try{const d=JSON.parse($('#mTa').value);if(!d.gastosFixos||!d.transacoesMensais||!d.metas)throw 0;S=Object.assign(d,{chat:S.chat,pagos:d.pagos||{},labels:d.labels||{},debitos:d.debitos||{},chartCfg:d.chartCfg||{},cartao:d.cartao||{},cartaoVenc:d.cartaoVenc||10,pessoas:d.pessoas});save();mo.style.display='none';renderAll()}catch(e){$('#mMsg').textContent='JSON inválido.'}};
function boot(){
 const c=cur(),p=fixosDe(c).filter(f=>!isPago(c,f.id)&&f.valor>0);
 if(p.length){const m='🔔 Fixos pendentes em '+mlabel(c)+': '+p.map(f=>f.nome+' (dia '+f.dia+', '+brl(f.valor)+')').join('; ')+'. Para dar baixa, diga “paguei o '+p[0].nome.toLowerCase()+'”.';if(!S.chat.length||S.chat[S.chat.length-1].t!==m){if(!S.chat.length)renderChat();say(m);save()}}
 renderAll();
}
boot();
}
