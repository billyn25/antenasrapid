export const assistantAssets='<link rel="stylesheet" href="/assets/community-assistant.css?v=1"><script type="module" src="/assets/community-assistant.js?v=1"></script>';

export function renderCommunityAssistant(){
 return `<section class="section wrap rapid-community-check" id="diagnostico-comunidad" aria-labelledby="rc-heading">
<div class="rc-card">
 <div class="rc-intro"><span class="rc-kicker">Asistente de antena colectiva</span><h2 id="rc-heading">¿Falla mi tele o la antena del edificio?</h2><p>En tres preguntas sabrás qué comprobar y qué contar al técnico si necesitas ayuda.</p></div>
 <div data-rc-fallback><p>Comparad el mismo canal en dos viviendas mientras ocurre el fallo. Si coincide, anotad las plantas o portales afectados. No abráis el armario de antena.</p><a href="#guia-averia-antena-colectiva">Ver la guía de comprobación →</a></div>
 <div data-rc-widget hidden>
  <div class="rc-progress"><span data-rc-progress></span><div class="rc-meter" aria-hidden="true"><i></i><i></i><i></i></div></div>
  <div data-rc-step><h3 tabindex="-1" id="rc-question" data-rc-question></h3><div class="rc-choices" data-rc-choices role="group" aria-labelledby="rc-question"></div></div>
  <div data-rc-result hidden>
   <div class="rc-advice"><h3 tabindex="-1" data-rc-title></h3><p data-rc-advice></p><p data-rc-extra></p><a data-rc-guide href="#guia-averia-antena-colectiva">Leer guía →</a></div>
   <label class="rc-label" for="rc-detail">Canales, plantas u hora del fallo <span>(opcional)</span></label>
   <input id="rc-detail" data-rc-detail type="text" autocomplete="off" maxlength="120" placeholder="Ej.: La 1 y La 2, plantas 2 y 3">
   <div class="rc-summary"><strong>Resumen para el técnico</strong><p data-rc-summary></p></div>
   <button type="button" class="rc-primary" data-rc-transfer>Llevar al formulario</button>
   <div class="rc-conflict" data-rc-conflict hidden><p data-rc-conflict-text></p><button type="button" class="rc-primary" data-rc-change>Cambiar a antena colectiva</button><button type="button" data-rc-note>Mantener mi servicio y añadir como nota</button></div>
   <p class="rc-small">Podrás editar el resumen allí. Este asistente no envía nada.</p>
  </div>
  <p class="rc-status" data-rc-status role="status"></p>
  <div class="rc-nav" data-rc-nav hidden><button type="button" data-rc-back>← Atrás</button><button type="button" data-rc-reset>Volver a empezar</button></div>
 </div>
</div></section>`;
}
