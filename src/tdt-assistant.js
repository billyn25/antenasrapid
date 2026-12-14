const stepNames=['¿Qué está fallando?','¿A cuántas tomas o viviendas afecta?','¿Cuándo ocurre?'];

export const questions=[
 {key:'symptom',options:[
  ['cortes','La imagen se pixela o se corta','la imagen se pixela o se corta'],
  ['faltan','Faltan algunos canales','faltan algunos canales'],
  ['ninguno','No veo ningún canal','no se ve ningún canal']
 ]},
 {key:'scope',options:[
  ['una','Solo en un televisor','solo en un televisor'],
  ['casa','En varias tomas de casa','en varias tomas de la vivienda'],
  ['vecinos','También les pasa a los vecinos','también ocurre en otras viviendas'],
  ['duda','Todavía no lo he comprobado','no he comprobado a quién más afecta']
 ]},
 {key:'timing',options:[
  ['ratos','Solo a ratos','ocurre a ratos'],
  ['siempre','Cada vez que pongo la TDT','ocurre cada vez que pongo la TDT'],
  ['corriente','Al apagar otro equipo o una regleta','ocurre al apagar otro equipo o una regleta'],
  ['duda','No sé cuándo sucede','no he identificado cuándo sucede']
 ]}
];

const community='/comunidades-de-vecinos/#guia-averia-antena-colectiva';
const reception='/comunidades-de-vecinos/#guia-resintonizar-tdt';
const intermittent='/comunidades-de-vecinos/#guia-cortes-senal-propagacion';
const power='/blog/tdt-regleta-amplificador-mastil/';

export function suggestTdt(answers){
 const vals=questions.map(({key,options})=>options.find(row=>row[0]===answers[key]));
 if(vals.some(row=>!row))return null;
 const {symptom,scope,timing}=answers;
 const summary='Asistente TDT: '+vals.map(row=>row[2]).join('; ')+'.';
 let result;
 if(scope==='vecinos'){
  result={title:'Primero, confirma el alcance con un vecino',tip:'Comparad el mismo canal de TDT a la misma hora. Apunta qué viviendas o plantas lo notan y desde cuándo. Si el mismo fallo coincide, avisad al administrador o responsable de la antena colectiva; ninguno necesita abrir el armario ni cambiar ajustes.',lead:'Un fallo en varias viviendas puede tener un origen común, pero hay que comprobar dónde.',url:community,link:'Preparar la revisión de la antena colectiva'};
 }else if(timing==='corriente'){
  result={title:'Fíjate en qué equipo se apaga a la vez',tip:'Si el otro televisor sigue encendido pero pierde la TDT justo al apagar esa regleta, anota si la señal vuelve al encenderla. No desenchufes equipos desconocidos, no abras aparatos ni cambies la fuente por una parecida.',lead:'En algunas instalaciones una fuente alimenta el amplificador que da señal a más de una toma.',url:power,link:'Leer la guía de la regleta y el amplificador'};
 }else if(symptom==='ninguno'){
  result={title:'Comprueba en qué entrada estás viendo la televisión',tip:'Si el cable de antena va directo al televisor, elige TV o Televisión en directo. Si usas un receptor TDT externo, verifica que esté encendido y elige su HDMI. Si la entrada es correcta y otra toma también falla, cuenta dónde ocurre antes de borrar la lista de canales.',lead:'«Sin señal» en una entrada HDMI y perder todos los canales de antena no son el mismo fallo.',url:reception,link:'Ver cuándo tiene sentido resintonizar'};
 }else if(scope==='una'){
  result={title:'Compara el mismo canal en otra toma',tip:'Si tienes otra tele con TDT, pon el mismo canal mientras ocurre el fallo. Si solo falla una, comprueba que el cable visible entre tele y toma esté bien conectado, sin desmontar ninguna pieza.',lead:'Una toma que falla sola no indica, por sí misma, que haya que cambiar la antena.',url:reception,link:'Qué comprobar antes de resintonizar'};
 }else if(symptom==='faltan'){
  result={title:'Apunta los canales que faltan y los que aún ves',tip:'Si puedes, compara esa lista en dos tomas. Si coinciden, facilita un canal que sí funciona y dos que fallen. Si la señal va y viene, conserva de momento la lista: una búsqueda durante el corte puede dejar canales fuera.',lead:'La comparación ayuda a distinguir una lista antigua de un problema de recepción o reparto.',url:reception,link:'Ver la guía de canales y resintonización'};
 }else{
  result={title:'Anota a qué hora pasa y en qué tomas',tip:'Durante el corte, apunta el nombre del canal, si también se corta el sonido y qué ocurre en otra toma. Compara los mismos canales cuando vuelva la imagen. Si el fallo se repite, lleva ese registro a la consulta.',lead:'No compres un filtro o un amplificador solo por ver la imagen a cuadros.',url:intermittent,link:'Consultar la guía de cortes a ratos'};
 }
 return {...result,summary};
}

export function mergeTdtSummary(current,summary,previous='',maxLength=800){
 const lines=String(current).split('\n');
 if(lines.includes(summary))return {value:current,added:true};
 const i=previous?lines.lastIndexOf(previous):-1;
 if(i>=0)lines[i]=summary;
 else if(!current)lines[0]=summary;
 else if(lines.at(-1)==='')lines[lines.length-1]=summary;
 else lines.push(summary);
 const candidate=lines.join('\n');
 return candidate.length>maxLength?{value:current,added:false}:{value:candidate,added:true};
}

function init(root){
 const disclosure=root.querySelector('details');
 const intro=root.querySelector('[data-tdt-intro]');
 const enhanced=root.querySelector('[data-tdt-enhanced]');
 const legend=root.querySelector('[data-tdt-question]');
 const prompt=root.querySelector('[data-tdt-prompt]');
 const choices=root.querySelector('[data-tdt-choices]');
 const progress=root.querySelector('[data-tdt-progress]');
 const back=root.querySelector('[data-tdt-back]');
 const restart=root.querySelector('[data-tdt-restart]');
 const stepBody=root.querySelector('[data-tdt-step]');
 const resultBody=root.querySelector('[data-tdt-result]');
 const title=root.querySelector('[data-tdt-title]');
 const lead=root.querySelector('[data-tdt-lead]');
 const tip=root.querySelector('[data-tdt-tip]');
 const guide=root.querySelector('[data-tdt-guide]');
 const summary=root.querySelector('[data-tdt-summary]');
 const info=root.querySelector('[data-tdt-info]');
 const prepare=root.querySelector('[data-tdt-prepare]');
 const form=document.querySelector('#contacto form[data-whatsapp-form]');
 const message=form?.elements.namedItem('message'),service=form?.elements.namedItem('service');
 if(!form||!message||!service||![...service.options].some(o=>o.value==='tdt'))return;
 let answers={},step=0,previous='';
 const draw=(focus=false)=>{
  info.textContent='';
  restart.hidden=step===0;
  back.hidden=step===0;
  stepBody.hidden=step===questions.length;
  resultBody.hidden=step!==questions.length;
  if(step===questions.length){
   const rec=suggestTdt(answers);
   if(!rec)return;
   progress.textContent='Resultado · comprobación orientativa';
   title.textContent=rec.title;lead.textContent=rec.lead;tip.textContent=rec.tip;
   guide.textContent=rec.link+' →';guide.href=rec.url;summary.textContent=rec.summary;
   if(focus)title.focus();
   return;
  }
  progress.textContent='Paso '+(step+1)+' de '+questions.length;
  legend.textContent=stepNames[step];
  choices.replaceChildren(...questions[step].options.map(([value,label])=>{
   const button=document.createElement('button');
   button.type='button';button.textContent=label;
   if(answers[questions[step].key]===value)button.classList.add('is-previous');
   button.addEventListener('click',()=>{answers[questions[step++].key]=value;draw(true);});
   return button;
  }));
  if(focus)prompt.focus();
 };
 back.addEventListener('click',()=>{step=Math.max(0,step-1);draw(true);});
 restart.addEventListener('click',()=>{answers={};step=0;draw(true);});
 prepare.addEventListener('click',()=>{
  const rec=suggestTdt(answers);
  if(!rec||form.hidden||!document.contains(form)){
   info.textContent='No hemos podido abrir el formulario. Puedes copiar el resumen de arriba y consultar los teléfonos del pie de página.';
   return;
  }
  const combined=mergeTdtSummary(message.value,rec.summary,previous,message.maxLength>0?message.maxLength:800);
  if(!combined.added){
   info.textContent='No hemos cambiado tu texto: no cabe el resumen en la descripción. Puedes copiarlo de arriba y pegarlo cuando tengas espacio.';
   return;
  }
  message.value=combined.value;previous=rec.summary;
  if(!service.value)service.value='tdt';
  service.dispatchEvent(new Event('change',{bubbles:true}));
  message.dispatchEvent(new Event('input',{bubbles:true}));
  info.textContent='Resumen añadido al formulario. No se ha enviado nada.';
  const first=['province','locality','phone'].map(name=>form.elements.namedItem(name)).find(e=>e&&!e.value.trim());
  try{history.replaceState(history.state,'','#contacto');}catch{}
  (first||message).focus();
 });
 enhanced.hidden=false;
 intro.hidden=true;
 draw();
 // Repeatedly following the in-page shortcut never resets a partially completed diagnosis.
 document.querySelectorAll('a[href="#diagnostico-tdt"]').forEach(a=>a.addEventListener('click',()=>{disclosure.open=true;}));
 if(location.hash==='#diagnostico-tdt')disclosure.open=true;
}

if(typeof document!=='undefined')document.querySelectorAll('[data-tdt-assistant]').forEach(init);
