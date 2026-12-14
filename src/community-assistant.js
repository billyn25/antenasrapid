export const questions=[
 {title:'¿Dónde falla la televisión?',options:{
   toma:'Solo en una tele o toma',vivienda:'En varias tomas de mi vivienda',planta:'En varios pisos del mismo portal',portales:'En varios portales o todo el edificio',duda:'Todavía no lo sé'}},
 {title:'¿Qué ocurre al ver la TDT?',options:{
   pixela:'La imagen se corta o se pixela',canales:'Faltan algunos canales',todos:'No se ve ningún canal',duda:'Todavía no lo he comprobado'}},
 {title:'¿Desde cuándo o en qué momento pasa?',options:{
   reciente:'Ha empezado hoy o hace poco',ratos:'Va y viene',continuo:'Pasa siempre desde hace días',duda:'No lo sé'}}
];
const scopes={
 toma:['Compara el mismo canal en otra toma','Si solo falla una tele, prueba con un cable de antena que sepas que funciona. Si puedes, comprueba el mismo canal en otra toma de casa antes de pedir una revisión de todo el edificio.'],
 vivienda:['Averigua si el fallo sale de tu vivienda','Pregunta a un vecino si ve ese mismo canal cuando a ti te falla. Si él lo ve bien, anota qué tomas de tu vivienda fallan y si alguna sigue funcionando.'],
 planta:['Anota qué plantas y viviendas coinciden','Comparad el mismo canal a la misma hora. Indicad una planta afectada y, si podéis, otra donde se vea bien. Así el técnico puede acotar qué parte de la distribución revisar.'],
 portales:['Comprueba si también coincide entre portales','Pedid a una vivienda de cada portal afectado que mire el mismo canal a la misma hora. Si coincide, avisad al administrador con los portales y la hora del primer fallo.'],
 duda:['Haz una comprobación con un vecino','Pregunta: «¿Estás viendo este canal en la TDT ahora mismo?». Si también le falla, anota su planta o portal. Si no puedes comprobarlo, indícalo tal cual al técnico.']
};
const symptoms={
 pixela:'Anota si se entrecorta también el sonido y qué canal estabas viendo.',
 canales:'Anota un canal que sí ves y otro que falta. Si la señal va y viene, no borres la lista de canales durante el corte.',
 todos:'Si usas un receptor TDT externo, verifica que esté encendido y que la tele esté en su entrada HDMI. Si la antena va directa a la tele, elige TV en directo.',
 duda:'Anota el mensaje exacto que aparece en pantalla si vuelves a ver el fallo.'
};
const timing={
 reciente:' Si sabes a qué hora empezó, apúntala.',
 ratos:' Apunta una hora en la que falle y otra en la que se recupere.',
 continuo:' Anota desde qué día se repite.',
 duda:''
};
const scopeNotes={toma:'una tele o toma',vivienda:'varias tomas de una vivienda',planta:'varios pisos del mismo portal',portales:'varios portales o todo el edificio',duda:'alcance por confirmar'};
const symptomNotes={pixela:'cortes o pixelación',canales:'faltan algunos canales',todos:'ningún canal de TDT',duda:'síntoma por confirmar'};
const timingNotes={reciente:'inicio reciente',ratos:'fallo intermitente',continuo:'fallo continuo desde hace días',duda:'inicio sin confirmar'};

export function assessment(answers,detail=''){
 if(!Array.isArray(answers)||answers.length!==questions.length||!answers.every((answer,i)=>Object.hasOwn(questions[i].options,answer)))return null;
 const [scope,symptom,when]=answers;
 const [title,advice]=scopes[scope];
 const note=String(detail).trim().replace(/\s+/gu,' ').slice(0,120);
 return {title,advice,extra:symptoms[symptom]+timing[when],
  guide:when==='ratos'?'#guia-cortes-senal-propagacion':'#guia-averia-antena-colectiva',
  guideLabel:when==='ratos'?'Qué anotar cuando la señal va y viene':'Cómo acotar la avería en una antena colectiva',
  summary:'Antena colectiva: '+[scopeNotes[scope],symptomNotes[symptom],timingNotes[when]].join(' · ')+(note?' · '+note:'')};
}

export function mergeCommunitySummary(current,summary,previous='',max=800){
 const lines=current.split('\n');
 if(lines.includes(summary))return current;
 const old=previous?lines.lastIndexOf(previous):-1;
 if(old>=0)lines[old]=summary;
 else if(!lines.at(-1))lines[lines.length-1]=summary;
 else lines.push(summary);
 const candidate=lines.join('\n');
 return candidate.length>max?null:candidate;
}

function init(root){
 const q=key=>root.querySelector('[data-rc-'+key+']');
 const form=document.querySelector('#contacto form[data-whatsapp-form]');
 const service=form?.elements.namedItem('service');
 const message=form?.elements.namedItem('message');
 if(!service||!message||![...service.options].some(o=>o.value==='amplificacion'))return;
 const answers=[];
 let step=0,previous='';
 const rec=()=>assessment(answers,q('detail').value);
 const refreshSummary=()=>{q('summary').textContent=rec()?.summary??'';};
 function draw(focus=false){
  const done=step===questions.length;
  q('step').hidden=done;q('result').hidden=!done;q('nav').hidden=step===0;
  q('conflict').hidden=true;q('status').textContent='';
  q('progress').textContent=done?'Resultado · qué comprobar':'Paso '+(step+1)+' de '+questions.length;
  root.querySelectorAll('.rc-meter i').forEach((el,i)=>el.classList.toggle('is-filled',i<=step));
  if(done){
   const result=rec();
   q('title').textContent=result.title;q('advice').textContent=result.advice;
   q('extra').textContent=result.extra+' No subas al tejado, no abras el armario ni cambies ajustes de la instalación común.';
   q('guide').href=result.guide;q('guide').textContent=result.guideLabel+' →';
   refreshSummary();
   if(focus)q('title').focus();
   return;
  }
  const item=questions[step];
  q('question').textContent=item.title;
  q('choices').replaceChildren(...Object.entries(item.options).map(([answer,label])=>{
   const button=document.createElement('button');
   button.type='button';button.textContent=label;
   button.classList.toggle('is-previous',answers[step]===answer);
   button.addEventListener('click',()=>{answers[step++]=answer;draw(true);});
   return button;
  }));
  if(focus)q('question').focus();
 }
 function transfer(mode){
  if(form.hidden||!document.contains(form)){
   q('status').textContent='No se ha podido abrir el formulario. Puedes copiar el resumen y usar los contactos de tu zona en el pie.';
   return;
  }
  if(mode==='ask'&&service.value&&service.value!=='amplificacion'){
   q('conflict-text').textContent='Ya elegiste «'+service.selectedOptions[0].textContent+'». ¿Qué quieres hacer con el resumen de antena?';
   q('conflict').hidden=false;q('change').focus();
   return;
  }
  const result=rec();
  if(!result)return;
  const merged=mergeCommunitySummary(message.value,result.summary,previous,message.maxLength>0?message.maxLength:800);
  if(merged===null){
   q('status').textContent='El resumen no cabe junto a tu descripción. No hemos cambiado tu texto ni el servicio. Puedes copiar el resumen de arriba.';
   return;
  }
  if(mode!=='note')service.value='amplificacion';
  message.value=merged;previous=result.summary;
  service.dispatchEvent(new Event('change',{bubbles:true}));
  message.dispatchEvent(new Event('input',{bubbles:true}));
  q('conflict').hidden=true;
  q('status').textContent='Resumen añadido al formulario. No se ha enviado nada.';
  try{history.replaceState(history.state,'','#contacto');}catch{}
  const fields=['province','locality','phone'].map(name=>form.elements.namedItem(name));
  (fields.find(el=>el&&!el.value.trim())||message).focus();
 }
 q('detail').addEventListener('input',refreshSummary);
 q('transfer').addEventListener('click',()=>transfer('ask'));
 q('change').addEventListener('click',()=>transfer('change'));
 q('note').addEventListener('click',()=>transfer('note'));
 q('back').addEventListener('click',()=>{step=Math.max(0,step-1);draw(true);});
 q('reset').addEventListener('click',()=>{step=0;answers.length=0;q('detail').value='';draw(true);});
 q('fallback').hidden=true;q('widget').hidden=false;draw();
}
if(typeof document!=='undefined')document.querySelectorAll('.rapid-community-check').forEach(init);
