# Central Rapid — gestión de trabajos

Fase 1: el propietario actual conserva su acceso, estadísticas e informes. Se añaden pestañas Consultas web, Avisos y Antenistas. El técnico, una vez dado de alta por el propietario, únicamente ve sus avisos. El acceso se comprueba en servidor, no ocultando pestañas.

## Flujo

1. El administrador crea una orden desde una consulta web o manualmente. Datos: cliente, teléfono, dirección, municipio, servicio, descripción, urgencia, fecha/hora de cita, antenista. Número correlativo de base de datos; origen web/call/WhatsApp/manual.
2. Asignación a usuario activo. Se registra la transición y se prepara una notificación de correo, sin datos personales del cliente en el correo. Reasignar retira acceso al antiguo técnico y notifica al nuevo. Borradores sin asignar son exclusivos del administrador.
3. En móvil el técnico acepta, indica cita, estado, intervención, materiales, desglose y fechas. No puede cambiar cliente, asignación, permisos ni acceder a otros avisos. Estados: pendiente, asignado, aceptado, concertado, en curso, pendiente de material, pendiente cliente, terminado, cancelado. El administrador valida y cierra/reabre la orden.
4. Dos importes: total al cliente (desplazamiento, material, mano de obra y otros), y total solicitado por el antenista por sus servicios, sin comisión automática. Guardar ambos en euros, con base económica comparable definida antes de calcular margen. Estado de cobro separado del trabajo, no confundir precio con pago. Sin emitir factura.
5. Historial por aviso, fechas y filtros por técnico/estado/mes. No se borran avisos por la limpieza de consultas de 90 días. El historial de cambios permite revisar trabajo/costes; no almacena contraseñas ni tokens.

## Seguridad y correo

- Reutilizar sesión de Supabase sin persistencia del token. Propietario de `rapid_private.owners`, no volver a codificar correo en el cliente. Alta/baja por ese propietario; cuentas confirmadas y sesión vigente. Nuevo esquema privado, RLS en todas las tablas, sin privilegios directos al cliente. RPC con controles de rol y asignación explícitos. No modificar Parte Digital ni las tablas/RPC de capturas existentes.
- Invitación y correo de aviso requieren un emisor transaccional verificado (dominio/cuenta Rapid). No enviar sin configurar; cola transaccional con clave idempotente y estado visible, reintento seguro. Un fallo de correo no pierde el aviso. No usar el servicio de correo de autenticación como proveedor de avisos.
- Prueba con dos técnicos sintéticos, propietario y no autorizado: visibilidad, modificación ajena, reasignación, desactivación, permisos de estadísticas, mantenimiento de consultas y exportación original. No abrir acceso a empleados en producción sin estas pruebas y alta controlada.

## Alta y notificaciones

Resend envía desde la dirección existente de Rapid. Configurar exclusivamente la variable privada `RAPID_RESEND_API_KEY` en Edge Functions; no incluir su valor en el repo ni en HTML. El dominio debe estar verificado con los registros de envío correspondientes. El correo contiene solo el número de aviso y enlace a la central, sin datos del cliente. No se toca el correo de recepción ni la configuración global de autenticación del proyecto compartido.

La función `rapid-jobs-mail` exige JWT y comprueba el propietario activo mediante la RPC de roles antes de usar credenciales privilegiadas. Al dar de alta se invita al técnico nuevo por enlace de un solo uso; el usuario establece su contraseña. Una cuenta existente confirmada se vincula sin cambiar sus credenciales. La cola de notificación se registra dentro de la transacción de asignación y el panel solicita el envío después; si falla, el trabajo queda guardado y se puede reintentar dentro del plazo de idempotencia. No confundir correo aceptado con lectura o entrega confirmada.

Pruebas locales (solo datos sintéticos): `node --test tests/rapid-central.test.mjs tests/rapid-pdf.test.mjs`, y los tres scripts `db/rapid-jobs-*-local-test.mjs` con PGlite 0.6.3, jsdom 27.4.0 y TypeScript 5.9.3 respectivamente instalados en entorno de pruebas. Verificar además la migración, la autorización real y el primer envío al destinatario de prueba antes de incorporar usuarios reales.
