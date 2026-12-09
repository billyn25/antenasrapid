/* Local, dependency-free PDF reports. Only explicitly supplied fields are rendered.
 * Standard PDF Helvetica / WinAnsi, no network, storage, Javascript or attachments.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RapidPDF=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const W=595.28,H=841.89,M=42,C=W-2*M,END=786;
 const INK='#20262c', MUTED='#52616b', BRAND='#bd532e', LIGHT='#f4f6f7', LINE='#e2e7ea', WHITE='#ffffff', GREEN='#255f43';
 const num=new Intl.NumberFormat('es-ES');
 const FIELDS=[['visits','Visitas con permiso'],['pages','Páginas vistas'],['phone','Clics en teléfono'],['whatsapp','WhatsApp directo'],['form_open','Aperturas del formulario'],['form_submit','Consultas preparadas'],['leads','Avisos guardados']];
 const SOURCE={directo:'Directo / sin referencia',interno:'Otra página de Rapid (sin origen externo atribuido)',google:'Google',bing:'Bing',duckduckgo:'DuckDuckGo',yahoo:'Yahoo',facebook:'Facebook',instagram:'Instagram',whatsapp:'WhatsApp',otros:'Otros referidores'};
 const SERVICE={tdt:'Antenas TDT',porteros:'Porteros automáticos',videoporteros:'Videoporteros',parabolicas:'Antenas parabólicas','tdt-satelite':'TDT por satélite HD',amplificacion:'Amplificación y distribución','cobertura-movil-servicio':'Cobertura móvil 4G/5G',tomas:'Tomas y cableado de TV',mantenimiento:'Mantenimiento',otros:'Otra consulta'};
 const special='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
 // Retain any character outside WinAnsi as an explicit Unicode code point.
 function clean(value){return Array.from(String(value??'').normalize('NFC').replace(/\r\n?/g,'\n')).map(c=>{const n=c.codePointAt(0);return c==='\n'||c==='\t'||(n>=32&&n<=126)||(n>=160&&n<=255)||special.includes(c)?c:'[U+'+n.toString(16).toUpperCase()+']';}).join('').replace(/\t/g,'    ');}
 function bytes(s){return Array.from(clean(s).replace(/\n/g,' '),c=>{const n=c.charCodeAt(0);return n<=255?n:special.indexOf(c)+128;});}
 function hex(s){return bytes(s).map(n=>n.toString(16).padStart(2,'0')).join('');}
 // AFM advance widths for the two standard PDF fonts, by CP1252 code.
 const widths=[[761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 761, 556, 761, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 761, 611, 761, 761, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 761, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500], [761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 761, 278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 761, 556, 761, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 761, 611, 761, 761, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 761, 500, 667, 278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556]];
 function width(s,size,bold){return bytes(s).reduce((a,b)=>a+widths[bold?1:0][b],0)*size/1000;}
 function wrap(value,max,size,bold=false){
  const lines=[];
  for(const para of clean(value).split('\n')){
   let row='';
   for(const part of para.match(/\S+| +/g)||[]){
    if(/^ +$/.test(part)){if(row)row+=part;continue;}
    if(width(row+part,size,bold)<=max){row+=part;continue;}
    if(row.trimEnd()){lines.push(row.trimEnd());row='';}
    if(width(part,size,bold)<=max){row=part;continue;}
    for(const c of part){if(row&&width(row+c,size,bold)>max){lines.push(row);row='';}row+=c;}
   }
   lines.push(row.trimEnd());
  }
  return lines;
 }
 const f=n=>Number(n.toFixed(3));
 const rgb=c=>[1,3,5].map(i=>f(parseInt(c.slice(i,i+2),16)/255)).join(' ');
 const count=n=>num.format(Number.isFinite(Number(n))?Number(n):0);
 const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('/'):String(s||'');
 const timestamp=s=>{const d=new Date(s);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(d):String(s||'');};
 function document(kind,start,end){
  const pages=[];let page,y;
  function rect(x,t,w,h,color){page.push(rgb(color)+' rg '+[f(x),f(H-t-h),f(w),f(h)].join(' ')+' re f');}
  function line(x,t,w,color=LINE){rect(x,t,w,.6,color);}
  function txt(x,t,s,size=10,bold=false,color=INK,right=false){const xx=right?x-width(s,size,bold):x;page.push('BT /F'+(bold?2:1)+' '+size+' Tf '+rgb(color)+' rg 1 0 0 1 '+f(xx)+' '+f(H-t-size)+' Tm <'+hex(s)+'> Tj ET');}
  function newPage(){page=[];pages.push(page);rect(0,0,W,65,INK);rect(0,65,W,4,BRAND);txt(M,17,'ANTENAS',21,true,WHITE);txt(M+107,17,'RAPID',21,true,'#f7a781');txt(W-M,21,kind,11,true,WHITE,true);txt(M,44,date(start)+' - '+date(end)+'  |  España peninsular',9,false,'#dbe1e5');y=86;}
  function ensure(h){if(y+h>END)newPage();}
  function para(s,{size=10,bold=false,color=MUTED,after=9,x=M,w=C}={}){for(const l of wrap(s,w,size,bold)){ensure(size+4);txt(x,y,l,size,bold,color);y+=size+4;}y+=after;}
  function heading(s){ensure(40);txt(M,y,s,14,true);y+=21;}
  function table(title,headers,sizes,rows,align=[]){
   const rendered=rows.map(row=>row.map((v,i)=>wrap(v,sizes[i]-14,9.5,i===0)));
   let first=true;
   function top(){heading(title+(first?'':' (continuación)'));rect(M,y,C,20,INK);let x=M;headers.forEach((v,i)=>{txt(align[i]?x+sizes[i]-7:x+7,y+5,v,9,true,WHITE,align[i]);x+=sizes[i];});y+=20;first=false;}
   if(!rendered.length){heading(title);para('Sin registros en el periodo.');return;}
   const heights=rendered.map(row=>Math.max(...row.map(l=>l.length))*12+7);
   ensure(21+20+heights[0]);top();
   rendered.forEach((row,index)=>{const h=heights[index];if(y+h>END){newPage();top();}rect(M,y,C,h,index%2?WHITE:LIGHT);let x=M;row.forEach((ls,i)=>{ls.forEach((s,j)=>txt(align[i]?x+sizes[i]-7:x+7,y+3+12*j,s,9.5,i===0,INK,align[i]));x+=sizes[i];});y+=h;line(M,y,C);});
   y+=11;
  }
  function summary(current,available){
   ensure(128);heading('Resumen del periodo');
   const gap=8,cardW=(C-3*gap)/4,cardH=49;
   FIELDS.forEach(([key,label],i)=>{const x=M+(i%4)*(cardW+gap),t=y+Math.floor(i/4)*(cardH+gap);rect(x,t,cardW,cardH,LIGHT);rect(x,t,2,cardH,key==='leads'?GREEN:BRAND);txt(x+9,t+6,available?count(current[key]):'N/D',19,true);wrap(label,cardW-18,9,true).forEach((l,j)=>txt(x+9,t+28+9*j,l,9,true,MUTED));});y+=2*cardH+gap+10;
  }
  function note(text){para(text,{size:9,color:MUTED,after:8});}
  function title(text){para(text,{size:21,bold:true,color:INK,after:4});}
  function kv(label,value){const lines=wrap(value,C-122,10);let at=0;while(at<lines.length){if(y+19>END)newPage();const n=Math.min(lines.length-at,Math.max(1,Math.floor((END-y-5)/14)));txt(M+5,y,label+(at?' (cont.)':''),10,true,INK);for(let i=0;i<n;i++)txt(M+115,y+14*i,lines[at+i],10,false,INK);y+=14*n+5;at+=n;}}
  function finish(){
   pages.forEach((p,i)=>{page=p;line(M,803,C);txt(M,811,'Antenas Rapid  |  '+kind,9,false,MUTED);txt(W-M,811,'Página '+(i+1)+' de '+pages.length,9,false,MUTED,true);});
   const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
   pages.forEach((p,i)=>{const stream=p.join('\n')+'\n';objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+2*i)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');});
   let pdf='%PDF-1.4\n', offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
   return new Uint8Array(Array.from(pdf,c=>c.charCodeAt(0)));
  }
  newPage();return {title,heading,para,note,table,summary,kv,ensure,finish};
 }
 function buildClient(data){
  const {start,end,coverageStart,comparisonAvailable,current={},previous={},days=[],localities=[],pages=[],entries=[],sources=[]}=data;
  const p=document('Informe de actividad web',start,end);
  p.title('Actividad y contactos');
  const before=coverageStart&&start<coverageStart;
  if(before)p.para('Medición iniciada el '+date(coverageStart)+' (día parcial). Los días anteriores no tienen datos disponibles; no equivalen a cero visitas.',{size:10,bold:true,color:BRAND});
  else if(coverageStart)p.note('Medición iniciada el '+date(coverageStart)+'. El día de inicio y el día actual pueden estar incompletos.');
  if(!comparisonAvailable)p.note('Comparación no disponible: aún no hay dos periodos completos y equivalentes con datos de medición.');
  if(!comparisonAvailable)p.summary(current,!coverageStart||end>=coverageStart);
  else p.table('Resumen del periodo',comparisonAvailable?['Indicador','Periodo','Anterior','Variación']:['Indicador','Total'],comparisonAvailable?[C-216,72,72,72]:[C-90,90],FIELDS.map(([key,label])=>{const a=Number(current[key]||0),b=Number(previous[key]||0);const delta=a-b;return comparisonAvailable?[label,count(a),count(b),(delta>0?'+':'')+count(delta)]:[label,count(a)];}),comparisonAvailable?[false,true,true,true]:[false,true]);
  p.table('Evolución diaria',['Fecha','Visitas','Vistas','Tel.','WA','Form.','Avisos'],[C-348,58,58,58,58,58,58],days.filter(d=>!coverageStart||d.date>=coverageStart).slice().sort((a,b)=>a.date.localeCompare(b.date)).map(d=>[date(d.date),count(d.visits),count(d.pages),count(d.phone),count(d.whatsapp),count(d.form_submit),count(d.leads)]),[false,true,true,true,true,true,true]);
  p.table('Localidades destacadas',['Localidad','Vistas','Tel.','WA','Form.'],[C-224,56,56,56,56],localities.slice(0,10).map(r=>[r.locality+', '+r.province,count(r.pages),count(r.phone),count(r.whatsapp),count(r.form_submit)]),[false,true,true,true,true]);
  const rankedPages=pages.slice(0,10), rankedEntries=entries.slice(0,10), path=r=>r?(r.path==='/'?'Portada':r.path):'';
  p.table('Páginas destacadas',['Más vistas','Vistas','De entrada','Entradas'],[C/2-50,50,C/2-58,58],Array.from({length:Math.max(rankedPages.length,rankedEntries.length)},(_,i)=>[path(rankedPages[i]),rankedPages[i]?count(rankedPages[i].n):'',path(rankedEntries[i]),rankedEntries[i]?count(rankedEntries[i].n):'']),[false,true,false,true]);
  p.table('Procedencia de las visitas',['Origen','Visitas'],[C-80,80],sources.map(r=>[SOURCE[r.source]||'Otros',count(r.n)]),[false,true]);
  p.heading('Cómo interpretar los datos');
  p.note('Las visitas, vistas y clics solo corresponden a usuarios que han dado permiso. Un clic no acredita que haya habido una llamada ni que se haya enviado un WhatsApp. Form. indica consultas preparadas; los avisos guardados se contabilizan aparte y no dependen del permiso de estadísticas.');
  p.note('Las páginas de entrada son la primera vista registrada de cada sesión en el intervalo. Una entrada interna no acredita un origen externo. Retención: 90 días. Este informe no contiene datos personales de clientes.');
  return p.finish();
 }
 function buildInternal({start,end,rows=[]}){
  const p=document('Avisos privados - uso interno',start,end);
  p.title('Registro de avisos');
  p.para('CONFIDENCIAL. Contiene teléfonos y detalles de clientes. No compartir como informe comercial.',{size:11,bold:true,color:BRAND});
  p.note(count(rows.length)+' avisos guardados. Consulta preparada para WhatsApp; no acredita mensaje enviado. No vincula avisos con identidades de estadísticas.');
  if(!rows.length)p.para('No hay avisos guardados en el periodo.');
  rows.forEach((r,i)=>{
   p.ensure(95);p.heading('Aviso '+(i+1)+'  |  '+timestamp(r.received_at));
   for(const [label,value] of [['Provincia',r.province],['Localidad',r.locality],['Teléfono',r.phone],['Servicio',SERVICE[r.service]||r.service],['Canales',r.channels],['Cuándo ocurre',r.timing],['Qué ocurre',r.issue],['Afecta a',r.scope],['Detalles',r.details],['Página',r.path]]){
    if(value!==null&&value!==undefined&&value!=='')p.kv(label,String(value));
   }
   p.note(' ');
  });
  p.note('Uso exclusivo para gestionar los avisos. Retención de los datos en la central: 90 días.');
  return p.finish();
 }
 return Object.freeze({buildClient,buildInternal});
});
