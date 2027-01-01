'use strict';
const q=selector=>document.querySelector(selector);
const qa=selector=>[...document.querySelectorAll(selector)];
const t=(english,polish)=>document.documentElement.lang==='pl'?polish:english;
const toggle=q('.toggle');
const closeMenu=()=>toggle.setAttribute('aria-expanded','false');
toggle.addEventListener('click',()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true')));
document.addEventListener('click',evt=>{if(!toggle.contains(evt.target))closeMenu()});
document.addEventListener('keydown',evt=>{if(evt.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){closeMenu();toggle.focus()}});
window.matchMedia('(max-width:820px)').addEventListener('change',closeMenu);

// Old bookmarks still point to the former homepage sections.
function openPreviousSection(){
 if(!document.documentElement.classList.contains('reviews'))return;
 const hash=window.location.hash;
 if(hash==='#book-heading'){
   const book=t('/books/sovereign-human-playbook','/pl/books/sovereign-human-playbook');
   window.location.replace(book+window.location.search+'#playbook-heading');
   return;
 }
 const aliases=new Map([['#main-content','main'],['#home-hero-heading','main'],['#home-four-ways-heading','example'],['#home-get-heading','included'],['#home-process-heading','included'],['#home-enquiry-heading','enquiry']]);
 const previous=aliases.get(hash);
 if(previous)document.getElementById(previous)?.scrollIntoView();
}
window.addEventListener('hashchange',openPreviousSection);
openPreviousSection();

// Language links carry only a whitelisted task, never the contents of a form.
const tasks=['enquiries','appointments','reports'];
let chosen='';
function selectTask(value){
 const key=tasks[Number(value)];
 if(!key||value==='')return;
 chosen=String(value);
 qa('[data-choice]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.choice===chosen)));
 qa('[data-case]').forEach(x=>x.hidden=x.dataset.case!==chosen);
 qa('.langs a:not([aria-current])').forEach(a=>a.setAttribute('href',a.pathname+'?task='+key+'#example'));
}
if(q('[data-choice]')){
 const fromLink=tasks.indexOf(new URLSearchParams(location.search).get('task'));
 if(fromLink>=0)selectTask(fromLink);
 qa('[data-choice]').forEach(x=>x.addEventListener('click',()=>selectTask(x.dataset.choice)));
}
const finding=q('#finding');
if(finding){
 q('[data-finding]').addEventListener('click',()=>{
   finding.showModal();q('[data-close-finding]').focus({preventScroll:true});finding.scrollTop=0;
 });
 q('[data-close-finding]').addEventListener('click',()=>finding.close());
 finding.addEventListener('click',e=>{if(e.target===finding)finding.close()});
}
if(q('#crm')){
 const replay=q('[data-replay]'), verdict=q('#verdict'), result=verdict.textContent;
 const rows=qa('[data-account]'), label=replay.querySelector('span'), replayLabel=label.textContent;
 const initial=t('New','Nowy'),target=t('Reviewed','Sprawdzony');
 const approvedAccount='Acme';
 const saved=new Map();
 let timers=[];
 const states={
  pending:t('Waiting','Oczekuje'),checking:t('Checking','Weryfikacja'),
  allowed:t('Allowed','Zezwolono'),denied:t('Blocked','Zablokowano')
 };
 function render(row,state){
  row.dataset.state=state;
  row.querySelector('.decision strong').textContent=states[state];
  row.querySelector('.saved b').textContent=saved.get(row.dataset.account);
 }
 function attempt(row){
  const name=row.dataset.account;
  const allowed=name===approvedAccount;
  if(allowed)saved.set(name,target);
  render(row,allowed?'allowed':'denied');
 }
 function finish(){
  timers.forEach(clearTimeout);timers=[];
  for(const row of rows)if(['pending','checking'].includes(row.dataset.state))attempt(row);
  verdict.textContent=result;
  label.textContent=replayLabel;
 }
 function play(){
  timers.forEach(clearTimeout);timers=[];
  for(const row of rows){saved.set(row.dataset.account,initial);render(row,'pending')}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    finish();verdict.textContent=t('Replay complete. ','Koniec symulacji. ')+result;return;
  }
  label.textContent=t('Show result','Pokaż wynik');
  verdict.textContent=t('Only Acme is approved. Checking the first request…','Zgoda dotyczy tylko firmy Acme. Sprawdzamy pierwszą próbę…');
  render(rows[0],'checking');
  timers.push(setTimeout(()=>{
   attempt(rows[0]);render(rows[1],'checking');
   verdict.textContent=t('Acme’s status changed. The agent now tries to change Initech’s status without approval.','Zapisano zmianę dla Acme. Agent próbuje teraz zmienić status firmy Initech bez zgody.');
  },1750),setTimeout(finish,4200));
 }
 replay.addEventListener('click',()=>timers.length?finish():play());
 q('[data-run]').addEventListener('click',event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)play()});
}
const modal=q('#contact'),form=q('form'),draft=q('#draft'),body=q('#draft pre'),error=q('.err'),status=q('#copied');
const fields=form.elements, topic=fields.topic;
const topicHint=()=>{if(topic)fields.need.placeholder=topic.selectedOptions[0].dataset.hint};
const clearButton=q('[data-clear]');
const contentFields=[fields.email,fields.need,fields.systems,fields.timing];
const hasContent=()=>contentFields.some(input=>input.value.length);
const notes=new Map();
const showClear=()=>{clearButton.hidden=!hasContent()&&notes.size===0};
const undecided=t('Not sure yet','Jeszcze nie wiem');
function editView(){
 form.hidden=false;draft.hidden=true;sendError.textContent='';status.textContent='';body.textContent='';clearErrors();showClear();
}
function reset(){
 notes.clear();form.reset();topicHint();editView();
}
function clearErrors(){
 error.textContent='';
 qa('[aria-invalid]').forEach(f=>{f.removeAttribute('aria-invalid');f.removeAttribute('aria-describedby')});
}
// Setting a different topic inside the form relabels the active draft.
topic?.addEventListener('change',()=>{selectTask(topic.value);topicHint()});
qa('[data-open]').forEach(x=>x.addEventListener('click',()=>{
 closeMenu();
if(finding?.open)finding.close();
 if(busy||issue||!success.hidden){modal.showModal();q('[data-close]').focus({preventScroll:true});modal.scrollTop=0;return}
 if(topic){
   if(x.hasAttribute('data-topic'))selectTask(x.dataset.topic);
   const target=x.dataset.topic??(hasContent()?topic.value:chosen);
   if(target!==topic.value){
     // Entering via another example keeps the previous text with its own example.
     if(hasContent())notes.set(topic.value,contentFields.map(el=>el.value));
     topic.value=target;
     const values=notes.get(target);
     contentFields.forEach((f,i)=>f.value=values?.[i]??'');
     notes.delete(target);
   }
   topicHint();
 }
 editView();modal.showModal();q('[data-close]').focus({preventScroll:true});modal.scrollTop=0;
}));
q('[data-close]').addEventListener('click',()=>modal.close());
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
form.addEventListener('input',()=>{clearErrors();showClear()});
modal.addEventListener('close',()=>{if(!busy&&!issue){if(!success.hidden)startAgain();else editView()}});
clearButton.addEventListener('click',()=>{
 abandon();reset();(topic||fields.email).focus();modal.scrollTop=0;
});
q('[data-unknown]')?.addEventListener('click',()=>{
 fields.timing.value=undecided;showClear();fields.timing.focus();fields.timing.select();
});
window.addEventListener('pagehide',()=>{
 abandon();setSending(false);reset();if(modal.open)modal.close();if(finding?.open)finding.close();
});
form.addEventListener('submit',e=>{
 e.preventDefault();clearErrors();
 const {email,need,systems,timing}=fields;
 const fail=(field,msg)=>{
   error.textContent=msg;field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','form-error');
   field.closest('label').append(error);field.focus();field.scrollIntoView({block:'center',behavior:'instant'});
 };
 if(!email.validity.valid||!email.value.includes('.')||!email.value.split('@').at(-1).includes('.'))return fail(email,t('Enter a valid email address.','Podaj prawidłowy adres e-mail.'));
 if(!need.value.trim())return fail(need,topic?t('Tell us which task you want to automate or fix.','Napisz, co chcesz zautomatyzować lub poprawić.'):t('Describe the action and its limits.','Opisz działanie agenta i jego ograniczenia.'));
 if(systems.required&&!systems.value.trim())return fail(systems,t('Name the systems the agent uses.','Podaj systemy, z których korzysta agent.'));
 const date=timing.value.trim()||(!topic?undecided:'');
 const parts=[q('.inner .eyebrow').textContent];
 if(topic?.value)parts.push(t('Task','Zadanie')+' — '+topic.selectedOptions[0].textContent);
 parts.push(t('Email','E-mail')+' — '+email.value.trim(),'',need.value.trim());
 if(systems.value.trim())parts.push(t('Systems','Systemy')+' — '+systems.value.trim());
 if(date)parts.push((topic?t('Timing','Termin'):t('Report needed by','Termin raportu'))+' — '+date);
 body.textContent=parts.join('\n');form.hidden=true;draft.hidden=false;body.focus({preventScroll:true});modal.scrollTop=0;
});
q('[data-edit]').addEventListener('click',()=>{editView();(topic||fields.need).focus()});
q('[data-clip]').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(body.textContent);status.textContent=t('Draft copied.','Skopiowano treść.')}
 catch{const r=document.createRange();r.selectNodeContents(body);let s=window.getSelection();s.removeAllRanges();s.addRange(r);status.textContent=t('Couldn’t copy automatically. Use your device’s Copy command on the selected text.','Nie udało się skopiować szkicu. Wybierz „Kopiuj” przy zaznaczonym tekście.')}
});

// V7 adds a submission step to the approved preview. Form contents stay in memory.
const verify=q('#verify'),success=q('[data-received]'),send=q('[data-send]'),sendError=q('[data-send-error]'),wait=q('[data-busy]');
const locale=document.documentElement.lang;
let busy=false,issue=null,requestKey='',requestText='',lastIssueText='',epoch=0;
function clearIssue(){
 issue=null;
 if(verify){
   verify.hidden=true;
   verify.reset();
   q('[data-check-error]').textContent='';
   q('[data-address]').textContent='';
 }
}
function abandon(){
 epoch++;clearIssue();requestText='';requestKey='';lastIssueText='';success.hidden=true;sendError.textContent='';
 q('[data-ref]').textContent='';
}
function setSending(on,msg=''){
 busy=on;
 for(const el of qa('[data-send],[data-edit],[data-verify],[data-back]'))el.disabled=on;
 wait.textContent=msg;modal.setAttribute('aria-busy',String(on));
}
function actionError(box,msg){
 box.textContent=msg;
 if(modal.open)box.focus();
}
async function postJSON(path,value){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
   const res=await fetch(path,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
     headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(value),signal:controller.signal});
   const data=await res.json().catch(()=>({}));
   if(!res.ok)throw Object.assign(new Error('Unconfirmed'),{status:res.status,field:data.field,code:data.code});
   return data;
 }finally{clearTimeout(timer)}
}
function failMessage(e,codeStep=false){
 if(e.status===429)return t('Too many attempts. Please wait a few minutes or email us below.','Zbyt wiele prób. Odczekaj kilka minut lub napisz do nas poniżej.');
 if(codeStep&&e.status===400)return t('Check the code or go back to request another one if it has expired.','Sprawdź kod. Jeśli wygasł, wróć i poproś o nowy.');
 if(e.field==='email')return t('Use a work email for this review or email us directly.','Podaj służbowy adres e-mail lub napisz do nas bezpośrednio.');
 if(e.status===400||e.status===413)return t('Check the details and email address. You can also email us directly.','Sprawdź opis i adres e-mail. Możesz też napisać do nas bezpośrednio.');
 if(e.code==='DELIVERY_UNCONFIRMED')return t('Delivery is uncertain. Please email us with this reference','Nie możemy potwierdzić wysyłki. Napisz do nas i podaj numer')+' '+requestKey;
 return t('We couldn’t confirm the result. Your details are still here. Try again or email us below.','Nie udało się potwierdzić wyniku. Dane pozostały w formularzu. Spróbuj ponownie lub napisz do nas poniżej.');
}
function received(ref){
 clearIssue();form.hidden=true;form.reset();body.textContent='';draft.hidden=true;status.textContent='';requestKey=requestText=lastIssueText='';
 q('[data-ref]').textContent=ref;success.hidden=false;q('[data-footnote]').hidden=true;
 if(modal.open){success.focus({preventScroll:true});modal.scrollTop=0}
}
function startAgain(){
 abandon();editView();q('[data-footnote]').hidden=false;
}
send.addEventListener('click',async()=>{
 if(busy||draft.hidden)return;
 const generation=epoch;
 sendError.textContent='';status.textContent='';
 const data={email:fields.email.value.trim().toLowerCase(),locale,need:fields.need.value.trim(),systems:fields.systems.value.trim(),timing:fields.timing.value.trim()};
 const brief=body.textContent;
 setSending(true,topic?t('Sending your enquiry…','Wysyłamy zapytanie…'):t('Requesting a code…','Prosimy o kod…'));
 try{
   if(topic){
     if(!requestKey||requestText!==brief){requestKey=crypto.randomUUID();requestText=brief}
     const ack=await postJSON('/api/automation/quote',{...data,topic:topic.value,requestId:requestKey});
     if(generation!==epoch)return;
     if(!ack.ok||ack.status!=='accepted'||ack.requestId!==requestKey)throw Error('Missing receipt');
     received(requestKey);return;
   }
   if(!issue||lastIssueText!==brief||Date.parse(issue.expiresAt)<=Date.now()){
     const res=await postJSON('/api/review/request',{email:data.email,locale,intent:'agent-action-security-review',scope:brief});
     if(generation!==epoch)return;
     if(res.channel!=='engage'||res.email!==data.email||res.status!=='issued'||res.admissionState!=='verification_sent'||!res.intakeId||!res.issuanceId||!(Date.parse(res.expiresAt)>Date.now()))throw Error('Missing issuance');
     issue=res;lastIssueText=brief;
   }
   draft.hidden=true;verify.hidden=false;verify.reset();q('[data-address]').textContent=issue.email;
   q('[data-check-error]').textContent='';
   if(modal.open){verify.elements.token.focus({preventScroll:true});modal.scrollTop=0}

 }catch(e){if(epoch===generation)actionError(sendError,failMessage(e))}
 finally{if(generation===epoch)setSending(false)}
});
if(verify){
 q('[data-back]').addEventListener('click',()=>{
   if(busy)return;clearIssue();editView();modal.scrollTop=0;fields.email.focus();
 });
 verify.addEventListener('submit',async e=>{
   e.preventDefault();
   if(busy||!issue||verify.hidden)return;
   const box=q('[data-check-error]'),generation=epoch;
   box.textContent='';
   const token=verify.elements.token.value.trim().toUpperCase().replace(/[\s-]/g,'');
   if(!/^[A-Z0-9]{12}$/.test(token))return actionError(box,t('Enter the 12-character code.','Wpisz 12-znakowy kod.'));
   if(!verify.elements.consent.checked)return actionError(box,t('Confirm you understand what this code does.','Potwierdź, że rozumiesz, do czego służy kod.'));
   if(Date.parse(issue.expiresAt)<=Date.now())return actionError(box,t('This code has expired. Go back to request a new one.','Kod wygasł. Wróć i poproś o nowy.'));
   setSending(true,t('Confirming…','Potwierdzamy…'));
   try{
     const ack=await postJSON('/api/verify-token',{issuanceId:issue.issuanceId,email:issue.email,token});
     if(generation!==epoch)return;
     if(ack.channel!=='engage'||ack.issuanceId!==issue.issuanceId||ack.email!==issue.email||ack.intakeId!==issue.intakeId||
       ack.status!=='verified'||ack.admissionState!=='admitted'||ack.assessmentRunId!==null||
       (ack.requestIntent&&ack.requestIntent!=='agent-action-security-review')||(ack.requestLocale&&ack.requestLocale!==locale)||
       ack.postVerifyPath!==(locale==='pl'?'/pl':'')+'/review/request/confirmed')throw Error('Unconfirmed');
     received(ack.intakeId);
   }catch(err){if(generation===epoch)actionError(box,failMessage(err,true))}
   finally{if(generation===epoch)setSending(false)}
 });
}
q('[data-finish]').addEventListener('click',()=>modal.close());
