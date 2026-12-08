
const $=id=>document.getElementById(id);const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=v=>v==null||v===''?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});const winnerIcon=(category,position)=>{const c=norm(category);if(position&&/rainha|princesa|diva/i.test(position))return '👑';if(position&&/passista/i.test(position))return '🎩';if(c.includes('rainha')||c.includes('diva'))return '👑';if(c.includes('passista'))return '🎩';return '';};const isWinnerTitle=t=>/^(rainha do carnaval|primeira princesa|segunda princesa|diva do samba \(plus size\)|passista de ouro|passista de prata)$/i.test(String(t||'').trim());
async function api(path){const r=await fetch(path,{cache:'no-store'});const type=r.headers.get('content-type')||'';if(!type.includes('application/json')){const body=(await r.text()).slice(0,160).replace(/\\s+/g,' ');throw Error('A rota '+path+' retornou '+(type||'conteúdo não JSON')+' (HTTP '+r.status+'). '+body)}let j;try{j=await r.json()}catch(e){throw Error('Resposta JSON inválida da rota '+path)}if(!r.ok||j.ok===false)throw Error(j.error||'Erro API (HTTP '+r.status+')');return j}
let syncingStage=false;
async function syncActiveStage(refresh=true){try{const data=await api('/api/active-stage');const active=String(data.stage||'AUDICAO').toUpperCase()==='CONCURSO'?'CONCURSO':'AUDICAO';if($('stage').value!==active){syncingStage=true;$('stage').value=active;syncingStage=false;if(refresh)await load();}return active}catch(e){$('status').textContent='Não foi possível sincronizar a etapa com a Central: '+e.message;return null}}
async function loadPresenterPublication(){
 try{const data=await api('/api/presenter-data');$('releasePresenter').checked=!!data.released;$('presenterPublicationStatus').textContent=data.released?'Resultado liberado: os seis vencedores estão visíveis ao apresentador.':'Resultado bloqueado: os vencedores permanecem ocultos.'}
 catch(e){$('presenterPublicationStatus').textContent='Falha ao consultar liberação: '+e.message}
}
$('releasePresenter').addEventListener('change',async()=>{
 const control=$('releasePresenter');control.disabled=true;
 try{const r=await fetch('/api/presenter-publication',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({released:control.checked})});const j=await r.json();if(!r.ok||j.ok===false)throw Error(j.error||'Não foi possível salvar o controle.');$('presenterPublicationStatus').textContent=j.released?'Resultado liberado para o apresentador.':'Resultado ocultado novamente.'}
 catch(e){control.checked=!control.checked;$('presenterPublicationStatus').textContent='Falha ao alterar liberação: '+e.message}
 finally{control.disabled=false}
});
async function load(){const stage=$('stage').value;$('presenterPublication').style.display=stage==='CONCURSO'?'block':'none';if(stage==='CONCURSO')await loadPresenterPublication();$('status').textContent='Consultando etapa '+stage+'…';$('tie').style.display=stage==='CONCURSO'?'block':'none';try{if(stage==='AUDICAO'){const [cr,ar,sr]=await Promise.all([api('/api/candidates'),api('/api/arrivals?stage=AUDICAO'),api('/api/scores')]);const arrivals=ar.arrivals||{},scores=sr.scores||{};let rows=(cr.candidates||[]).filter(c=>arrivals[String(c.id)]&&String(arrivals[String(c.id)].status||'PRESENTE')==='PRESENTE').map(c=>{const ev=Object.values(scores[String(c.id)]||{}).filter(s=>s&&s.communication!=null&&s.samba!=null);return {...c,count:ev.length,total:ev.reduce((n,s)=>n+Number(s.communication)+Number(s.samba),0),samba:ev.reduce((n,s)=>n+Number(s.samba),0)}});rows.sort((a,b)=>norm(a.category).localeCompare(norm(b.category))||b.total-a.total||b.samba-a.samba||a.name.localeCompare(b.name));$('thead').innerHTML='<tr><th>Categoria</th><th>Candidata(o)</th><th>Avaliações completas</th><th>Total acumulado</th><th>Samba (desempate)</th><th>Status</th></tr>';$('rows').innerHTML=rows.map(x=>`<tr><td>${esc(x.category)}</td><td>${esc(x.name)}</td><td>${x.count}/5</td><td>${x.count?fmt(x.total):'—'}</td><td>${x.count?fmt(x.samba):'—'}</td><td>${x.count>=5?'Completa':x.count?'Parcial':'Aguardando notas'}</td></tr>`).join('')||'<tr><td colspan="6">Sem participantes presentes.</td></tr>';$('summary').innerHTML=`<div>Candidatos presentes <b>${rows.length}</b></div><div>Apurações completas <b>${rows.filter(x=>x.count>=5).length}</b></div><div>Parciais <b>${rows.filter(x=>x.count>0&&x.count<5).length}</b></div>`;$('explain').textContent='Audição: a pontuação soma Comunicação e Samba por avaliador com os dois critérios válidos. Classificação e notas da etapa Concurso são mantidas separadamente.';}else{const [j,roster]=await Promise.all([api('/api/contest-results'),api('/api/evaluators?stage=CONCURSO')]);const expectedEvaluators=(roster.evaluators||[]).length;let rows=j.results||[];const order=[];if($('sambaTie').checked)order.push('samba');if($('commTie').checked)order.push('communication_elegance');rows.sort((a,b)=>norm(a.category).localeCompare(norm(b.category))||Number(b.total??-1)-Number(a.total??-1)||order.reduce((d,k)=>d||(Number(b[k]??-1)-Number(a[k]??-1)),0)||a.name.localeCompare(b.name));$('thead').innerHTML='<tr><th>Categoria</th><th>Participante</th><th>Estética + Simpatia</th><th>Comunicação + Elegância</th><th>Samba no Pé</th><th>Total parcial/final</th><th>Avaliações completas</th><th>Status / título</th></tr>';$('rows').innerHTML=rows.map(x=>`<tr><td>${esc(x.category)}</td><td>${esc(x.name)}${isWinnerTitle(x.title)?' '+winnerIcon(x.category,x.title):''}</td><td>${fmt(x.aesthetics_sympathy)}</td><td>${fmt(x.communication_elegance)}</td><td>${fmt(x.samba)}</td><td><b>${fmt(x.total)}</b></td><td>${x.complete_evaluators||0}/${x.expected_evaluators??expectedEvaluators}</td><td>${esc(x.title?(x.status==='Final'?x.title:x.title+' — PROVISÓRIO'):x.status||'Aguardando notas')}</td></tr>`).join('')||'<tr><td colspan="8">Ainda não há resultados do Concurso.</td></tr>';$('summary').innerHTML=`<div>Participantes classificados da Audição <b>${rows.length}</b></div><div>Apurações completas <b>${rows.filter(x=>x.complete).length}</b></div><div>Parciais <b>${rows.filter(x=>x.complete_evaluators>0&&!x.complete).length}</b></div>`;$('explain').textContent=expectedEvaluators===0?'Concurso: nenhum avaliador cadastrado na Central. Cadastre os nomes para que a apuração possa ser finalizada. Passistas não recebem critério Estética Corporal + Simpatia.':'Concurso: classificação provisória calculada com as avaliações completas já recebidas, independentemente de haver 1 ou '+expectedEvaluators+' avaliadores cadastrados. Os títulos provisórios podem mudar conforme novas notas forem registradas; o status Final aparece quando todos os avaliadores cadastrados tiverem enviado avaliação completa. Passistas não recebem critério Estética Corporal + Simpatia.';}$('status').textContent='Atualizado às '+new Date().toLocaleTimeString('pt-BR')+'.'}catch(e){$('status').textContent='Falha ao carregar: '+e.message}}
$('stage').addEventListener('change',load);$('refresh').addEventListener('click',load);$('report').addEventListener('click',generateReport);$('excelExport').addEventListener('click',exportExcel);

async function exportExcel(){
 const stage=$('stage').value;
 $('status').textContent='Preparando planilha…';
 try{
  let candidates,scoreMap,evaluators,criterionKeys,criterionLabels;
  if(stage==='AUDICAO'){
   const [c,a,s,e]=await Promise.all([api('/api/candidates'),api('/api/arrivals?stage=AUDICAO'),api('/api/scores'),api('/api/evaluators?stage=AUDICAO')]);
   const arrivals=a.arrivals||{};
   candidates=(c.candidates||[]).filter(x=>arrivals[String(x.id)]&&String(arrivals[String(x.id)].status||'PRESENTE')==='PRESENTE');
   scoreMap=s.scores||{};evaluators=e.evaluators||[];
   criterionKeys=['communication','samba'];criterionLabels=['Comunicação','Samba no Pé'];
  }else{
   const [c,e]=await Promise.all([api('/api/contest-report-data'),api('/api/evaluators?stage=CONCURSO')]);
   candidates=c.candidates||[];scoreMap=c.scores||{};evaluators=e.evaluators||[];
   criterionKeys=['aesthetics_sympathy','communication_elegance','samba'];criterionLabels=['Estética Corporal + Simpatia','Comunicação e Elegância','Samba no Pé'];
  }
  const criteriaFor=x=>stage==='AUDICAO'?criterionKeys:(norm(x.category).includes('passista')?criterionKeys.slice(1):criterionKeys);
  const quote=value=>{let s=String(value??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[['Participante','Categoria','Jurado(a)','...criterionLabels]];
  const sorted=[...candidates].sort((a,b)=>norm(a.category).localeCompare(norm(b.category))||norm(a.name).localeCompare(norm(b.name)));
  for(const c of sorted){
   const applicable=criteriaFor(c),entries=scoreMap[String(c.id)]||{};
   const judges=evaluators.length?evaluators:[''];
   for(const ev of judges){
    const scores=entries[ev]||{};
    rows.push([c.name,c.category,ev,...criterionKeys.map(k=>applicable.includes(k)&&scores[k]!=null?fmt(scores[k]):'')]);
   }
  }
  const csv=String.fromCharCode(65279)+rows.map(row=>row.map(quote).join(';')).join(String.fromCharCode(13,10));
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='resultados-'+stage.toLowerCase()+'.csv';
  document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  $('status').textContent='Planilha baixada. Abra o arquivo CSV no Excel.';
 }catch(e){$('status').textContent='Não foi possível exportar para Excel: '+e.message}
}
async function generateReport(){
 const reportTab=window.open('about:blank','_blank');
 if(!reportTab){$('status').textContent='Permita pop-ups para abrir o relatório em uma nova aba.';return;}
 const stage=$('stage').value;
 $('status').textContent='Preparando relatório detalhado…';
 try{
  let heading, candidates, scoreMap, evaluators, criterionKeys, criterionLabels;
  if(stage==='AUDICAO'){
   const [c,a,s,e]=await Promise.all([api('/api/candidates'),api('/api/arrivals?stage=AUDICAO'),api('/api/scores'),api('/api/evaluators?stage=AUDICAO')]);
   const arrivals=a.arrivals||{};
   candidates=(c.candidates||[]).filter(x=>arrivals[String(x.id)]&&String(arrivals[String(x.id)].status||'PRESENTE')==='PRESENTE');
   scoreMap=s.scores||{}; evaluators=e.evaluators||[];
   criterionKeys=['communication','samba'];criterionLabels=['Comunicação','Samba no Pé'];heading='Relatório detalhado — Audição';
  }else{
   const [c,e]=await Promise.all([api('/api/contest-report-data'),api('/api/evaluators?stage=CONCURSO')]);
   candidates=c.candidates||[];scoreMap=c.scores||{};evaluators=e.evaluators||[];
   criterionKeys=['aesthetics_sympathy','communication_elegance','samba'];criterionLabels=['Estética Corporal + Simpatia','Comunicação e Elegância','Samba no Pé'];heading='Relatório detalhado — Concurso';
  }
  const criteriaFor=x=>stage==='AUDICAO'?criterionKeys:(norm(x.category).includes('passista')?criterionKeys.slice(1):criterionKeys);
  const escHtml=esc;
  const sorted=[...candidates].sort((a,b)=>norm(a.category).localeCompare(norm(b.category))||norm(a.name).localeCompare(norm(b.name)));
  const cards=sorted.map(c=>{
   const applicable=criteriaFor(c), entries=scoreMap[String(c.id)]||{};
   const rows=evaluators.map(ev=>{
    const v=entries[ev]||{};
    return '<tr><td>'+escHtml(ev)+'</td>'+applicable.map(k=>'<td>'+(v[k]!=null?fmt(v[k]):'—')+'</td>').join('')+'</tr>';
   }).join('')||'<tr><td colspan="'+(applicable.length+1)+'">Nenhum jurado cadastrado.</td></tr>';
   return '<section class="person"><h2>'+escHtml(c.name)+' <small>('+escHtml(c.category)+')</small></h2><table><thead><tr><th>Jurado(a)</th>'+applicable.map(k=>'<th>'+escHtml(criterionLabels[criterionKeys.indexOf(k)])+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></section>';
  }).join('')||'<p>Nenhum participante.</p>';
  const doc='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+heading+'</title><style>*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#302329;margin:0;padding:18px}header{border-bottom:4px solid #c8102e;padding:0 0 8px;margin-bottom:16px}h1{color:#c8102e;font-size:22px;margin:0}.person{break-inside:avoid;margin:12px 0;border:1px solid #e5b7be;padding:10px;border-radius:6px}h2{font-size:16px;margin:0 0 8px;color:#302329}small{font-weight:normal}table{width:100%;border-collapse:collapse;font-size:11px}th{background:#c8102e;color:white;print-color-adjust:exact}td,th{border:1px solid #d9c5c8;padding:6px;text-align:left}button{margin-top:12px;padding:8px 12px}@media print{body{padding:10mm}button{display:none}}</style></head><body><header><h1>'+heading+'</h1></header>'+cards+'<p><button onclick="window.print()">Imprimir / Salvar PDF</button></p></body></html>';
  reportTab.document.open();reportTab.document.write(doc);reportTab.document.close();
  $('status').textContent='Relatório preparado. Na janela de impressão, escolha “Salvar como PDF”.';
  reportTab.focus();
  setTimeout(()=>{try{reportTab.print()}catch(e){$('status').textContent='Relatório aberto. Use Imprimir e escolha “Salvar como PDF”.'}},500);
 }catch(err){$('status').textContent='Não foi possível gerar relatório: '+err.message}
}$('stage').addEventListener('change',()=>{if(!syncingStage)load()});
$('sambaTie').addEventListener('change',load);$('commTie').addEventListener('change',load);
(async()=>{await syncActiveStage(false);await load();setInterval(()=>syncActiveStage(true),3000);window.addEventListener('focus',()=>syncActiveStage(true));})();
