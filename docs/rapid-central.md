# Central privada de avisos y estadísticas de Antenas Rapid

Acceso: `/central-avisos/`. La página pública solo contiene el formulario de acceso, sin datos. El API de lectura requiere una cuenta confirmada incluida en la lista privada de propietarios Rapid y una sesión válida. El proyecto Supabase se comparte para evitar una segunda infraestructura; las tablas, autorización, sesión del navegador (token solo en memoria, no almacenado; al recargar hay que entrar de nuevo) y funciones son distintas de Parte Digital. No se modifica el esquema ni configuración de dicha aplicación.

## Datos y límites

- Visitas y clics se miden solo a partir de la aceptación explícita de estadísticas. La preferencia de consentimiento dura 180 días y se recuerda mediante almacenamiento local y una cookie técnica que solo contiene la elección y fecha; el identificador aleatorio es de sesión y rota tras 30 minutos de inactividad. No se cruzan identificadores con consultas/avisos. Se guardan exclusivamente rutas canónicas de catálogo, tipo del evento y una categoría de origen (no dominio externo arbitrario, URL completa, búsqueda, teléfono, texto, huella de dispositivo ni dirección IP).
- Los datos de contacto se recogen únicamente al pulsar el botón validado Continuar en WhatsApp, con información previa y política actualizada. No se registra mientras se escribe. La aplicación intenta guardar el aviso y sigue con WhatsApp incluso cuando no hay red, hay un error o se agota la espera.
- Las métricas no representan a todos los visitantes, llamadas completadas ni mensajes enviados. Solo son sesiones estimadas con consentimiento, clics observados y consultas preparadas. La cuota limita abusos y almacenamiento, pero no garantiza que no haya tráfico falso.
- Retención: eventos y avisos 90 días, borrado programado diario en el esquema Rapid. Cuotas técnicas 2 días. El informe para clientes excluye todos los datos personales; los avisos pueden copiarse individualmente o exportarse como un PDF privado de uso interno desde la sección Avisos guardados, previa advertencia.
- El informe para clientes se descarga directamente como PDF A4, con los agregados del rango, sin cabecera ni pie del navegador. El día de inicio de captura fue el 9/12/2026 (parcial); los días anteriores no tienen datos y no se comparan periodos incompletos. Los avisos privados se recuperan con la sesión autorizada por día y se exportan por separado, sin persistirlos en el navegador.
- La captura se controla por separado en `rapid_private.settings`; iniciar con ambas opciones en falso. Habilitar solo después de las comprobaciones del panel, consentimiento, políticas y API. No se expone ninguna clave privilegiada al cliente.

## Despliegue y mantenimiento

La compilación Netlify conserva el pipeline SEO anterior y añade al final `node scripts/rapid-central.mjs`. El panel queda fuera del sitemap y tiene cabeceras noindex, no-store, CSP y prohibición de iframe. Las páginas públicas mantienen sus canonicals y el destinatario WhatsApp regional.

`db/rapid-central.sql` contiene el esquema aislado y RPC. `db/rapid-pages.sql` es el catálogo de rutas de las 3.841 URLs indexables vigentes; actualizarlo si se añaden o cambian rutas, preservando el historial. `db/rapid-retention.sql` instala/programa la purga diaria con pg_cron. Las correcciones de columnas y periodo documentan migraciones desplegadas posteriormente. No ejecutar estas migraciones de alta de nuevo en la misma base. `db/rapid-central-tests.sql` verifica permisos y datos sintéticos en transacción revertida; solo ejecutar como administrador antes de activar la captura, con tablas vacías.

Pruebas de cliente: `node --test tests/rapid-central.test.mjs tests/home-contact-phone.test.mjs`. Verificar consentimientos, no rastreo al rechazar, navegación WhatsApp, autenticación y agregados. No introducir datos reales de usuarios en las pruebas.

En una instalación nueva, establecer en la sesión SQL de administrador la variable `rapid.owner_email` con el correo autorizado antes de ejecutar el esquema. No guardar ese valor privado en el repositorio.
