export const coverage='https://television.digital.gob.es/television-digital/tdt/consulta-la-cobertura-tdt-de-tu-localidad';
const group={
 mpe2:['MPE2',3],
 mpe3:['MPE3',4],
 rge2:['RGE2',1]
};
export const networkGuide={
 lasexta:{label:'laSexta HD',companion:'Antena 3 HD',group:group.mpe2,direct:'https://www.atresplayer.com/directos/lasexta/'},
 antena3:{label:'Antena 3 HD',companion:'laSexta HD',group:group.mpe2},
 telecinco:{label:'Telecinco HD',companion:'Cuatro HD',group:group.mpe3,direct:'https://www.telecinco.es/endirecto/'},
 antena3uhd:{label:'Antena 3 UHD',companion:'Telecinco UHD',group:group.rge2,hd:'Antena 3 HD'},
 telecincouhd:{label:'Telecinco UHD',companion:'Antena 3 UHD',group:group.rge2,hd:'Telecinco HD',direct:'https://www.telecinco.es/endirecto/'}
};
export const symptoms={
 missing:'Ha desaparecido',
 breaks:'Se pixela o se corta',
 other:'Se ve en otra tele'
};
export function diagnose(id,signal,town,index){
 if(!Object.hasOwn(networkGuide,id)||!Object.hasOwn(symptoms,signal))return null;
 const channel=networkGuide[id];
 const number=town&&Array.isArray(index?.frequencies?.[town[4]])?index.frequencies[town[4]][channel.group[1]]:null;
 const uhf=Number.isInteger(number)&&number>=21&&number<=48?number:null;
 const steps=[];
 if(channel.hd)steps.push('Si '+channel.hd+' se ve pero la versión UHD no aparece, comprueba que el televisor o receptor admite DVB-T2 y HEVC. Que la pantalla sea 4K no basta.');
 if(signal==='other'){
  steps.push('Confirma que las dos teles usan la antena y la misma versión del canal (HD o UHD), no una app o un aparato por HDMI.');
  steps.push('Prueba el televisor que falla en la toma que funciona, si puedes hacerlo con seguridad. Si el fallo se queda en la toma, empieza por revisar el cable corto y la toma; si sigue al televisor, revisa sus ajustes o compatibilidad.');
 }else{
  steps.push('Prueba '+channel.companion+' en la misma tele, desde la entrada de antena TDT.');
  steps.push(signal==='breaks'
   ?'Si los dos se cortan, compara el mismo canal en otra toma a la misma hora. No borres la lista mientras falla. Si también les pasa a varios vecinos que comparten antena, avisa al responsable de la instalación.'
   :'Si el otro canal se ve estable, revisa primero la lista completa, el final de la lista y los favoritos. Si los dos faltan, compara en otra toma antes de dar por averiada la antena.');
 }
 return {channel,uhf,steps};
}
