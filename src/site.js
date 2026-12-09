(() => {
  // Interacción de interfaz y aviso informativo de privacidad. Sin analítica ni publicidad.
  const normalize = value => value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const head = document.querySelector('.head');
  const menuToggle = head?.querySelector('.menu-toggle');
  const menu = menuToggle && document.getElementById(menuToggle.getAttribute('aria-controls'));
  if (menu && menuToggle) {
    const mobileMenu = window.matchMedia('(max-width:1000px)');
    const label = menuToggle.querySelector('.menu-toggle-label');
    const setMenuOpen = open => {
      menu.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      label.textContent = open ? 'Cerrar' : 'Menú';
    };
    // Sin JavaScript los enlaces permanecen visibles.
    head.classList.add('menu-ready');
    menuToggle.addEventListener('click', () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || !mobileMenu.matches) return;
      setMenuOpen(false);
      if (link.hash && link.pathname === window.location.pathname) {
        const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
        if (target) {
          if (!target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
            target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
          }
          target.focus({ preventScroll: true });
        }
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
      setMenuOpen(false);
      menuToggle.focus();
    });
    document.addEventListener('click', event => {
      if (mobileMenu.matches && !head.contains(event.target)) setMenuOpen(false);
    });
    mobileMenu.addEventListener('change', () => setMenuOpen(false));
  }

  for (const network of document.querySelectorAll('[data-footer-network]')) {
    const compactFooter = window.matchMedia('(max-width:640px)');
    // El HTML mantiene todos los destinos abiertos cuando no hay JavaScript.
    const fitNetwork = () => { network.open = !compactFooter.matches; };
    fitNetwork();
    compactFooter.addEventListener('change', fitNetwork);
  }

  const contactForm = document.querySelector('[data-whatsapp-form]');
  if (contactForm) {
    const province = contactForm.elements.namedItem('province');
    const locality = contactForm.elements.namedItem('locality');
    const phone = contactForm.elements.namedItem('phone');
    const service = contactForm.elements.namedItem('service');
    const message = contactForm.elements.namedItem('message');
    const receptionFields = contactForm.querySelector('[data-reception-fields]');
    const channels = contactForm.elements.namedItem('channels');
    const doorphoneFields = contactForm.querySelector('[data-doorphone-fields]');
    const doorphoneIssue = contactForm.elements.namedItem('doorphoneIssue');
    const doorphoneScope = contactForm.elements.namedItem('doorphoneScope');
    const timing = contactForm.elements.namedItem('timing');
    const status = contactForm.querySelector('[data-contact-status]');
    if (province && locality && service && message && status) {
      const optionNames = select => new Map([...select.options]
        .filter(option => option.value && !option.disabled)
        .map(option => [option.value, option.textContent.trim()]));
      const provinceNames = optionNames(province);
      const serviceNames = optionNames(service);
      const timingNames = timing ? optionNames(timing) : new Map();
      const issueNames = doorphoneIssue ? optionNames(doorphoneIssue) : new Map();
      const scopeNames = doorphoneScope ? optionNames(doorphoneScope) : new Map();
      const receptionServices = new Set(['tdt', 'parabolicas', 'tdt-satelite', 'amplificacion', 'tomas', 'mantenimiento']);
      const updateReceptionFields = () => {
        if (!receptionFields || !channels || !timing) return false;
        const active = receptionServices.has(service.value);
        receptionFields.hidden = !active;
        receptionFields.disabled = !active;
        channels.disabled = !active;
        timing.disabled = !active;
        return active;
      };
      const updateDoorphoneFields = () => {
        if (!doorphoneFields || !doorphoneIssue || !doorphoneScope) return false;
        const active = service.value === 'porteros' || service.value === 'videoporteros';
        doorphoneFields.hidden = !active;
        doorphoneFields.disabled = !active;
        doorphoneIssue.disabled = !active;
        doorphoneScope.disabled = !active;
        return active;
      };
      const centralProvinces = new Set(['madrid', 'toledo', 'guadalajara']);
      const zoneName = () => centralProvinces.has(province.value)
        ? 'Madrid, Guadalajara y Toledo'
        : 'Zona norte y Castilla y León';
      const setStatus = (text, error = false) => {
        status.textContent = text;
        status.classList.toggle('is-error', error);
      };
      const destinationForProvince = () => {
        if (!provinceNames.has(province.value)) return null;
        const region = [...document.querySelectorAll('footer .regional-contact')]
          .find(card => card.querySelector('strong')?.textContent.trim() === zoneName());
        const href = region?.querySelector('.regional-whatsapp')?.getAttribute('href');
        if (!href) return null;
        try {
          const destination = new URL(href);
          if (destination.origin !== 'https://wa.me' || destination.username || destination.password || !/^\/\d{10,15}$/.test(destination.pathname)) return null;
          destination.search = '';
          destination.hash = '';
          return destination;
        } catch {
          return null;
        }
      };
      const updateZoneStatus = () => {
        if (!province.value) return setStatus('');
        if (!provinceNames.has(province.value)) return setStatus('Elige una zona de la lista.', true);
        if (!destinationForProvince()) return setStatus('No se ha podido preparar el contacto. Utiliza el WhatsApp de tu zona en el pie de página.', true);
        const destinationLabel = centralProvinces.has(province.value) ? zoneName() : 'la zona norte y Castilla y León';
        setStatus(`Tu consulta irá al equipo de ${destinationLabel}.`);
      };
      const validateLocality = () => locality.setCustomValidity(
        locality.value && !locality.value.trim() ? 'Escribe tu localidad, sin dejar solo espacios.' : ''
      );
      const validatePhone = () => {
        if (!phone) return; // Compatibilidad con documentos antiguos en caché.
        const value = phone.value.trim();
        const digitCount = value.replace(/\D/g, '').length;
        phone.setCustomValidity(value && /^[+\d\s().-]+$/.test(value) && digitCount >= 6
          ? '' : 'Introduce un teléfono de contacto válido, incluido el prefijo internacional si procede.');
      };
      province.addEventListener('change', updateZoneStatus);
      phone?.addEventListener('input', validatePhone);
      phone?.addEventListener('change', validatePhone);
      locality.addEventListener('input', validateLocality);
      service.addEventListener('change', () => {
        updateReceptionFields();
        updateDoorphoneFields();
        updateZoneStatus();
      });

      for (const link of document.querySelectorAll('[data-contact-service]')) {
        link.addEventListener('click', event => {
          if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const selected = link.getAttribute('data-contact-service');
          if (!serviceNames.has(selected)) {
            event.preventDefault();
            setStatus('Elige un servicio de la lista para preparar tu consulta.', true);
            service.focus();
            return;
          }
          service.value = selected;
          const receptionActive = updateReceptionFields();
          const doorphoneActive = updateDoorphoneFields();
          updateZoneStatus();
          const detailField = doorphoneActive ? doorphoneIssue
            : receptionActive && link.getAttribute('data-contact-reception') === 'true' ? channels : message;
          const nextField = !provinceNames.has(province.value) ? province : !locality.value.trim() ? locality : phone && !phone.value.trim() ? phone : detailField;
          // El enlace lleva a #contacto; después acercamos el foco al campo pendiente.
          window.requestAnimationFrame(() => nextField.focus());
        });
      }

      let navigating = false;
      contactForm.addEventListener('submit', event => {
        if (navigating) { event.preventDefault(); return; }
        event.preventDefault();
        validateLocality();
        validatePhone();
        const receptionActive = updateReceptionFields();
        const doorphoneActive = updateDoorphoneFields();
        if (!contactForm.reportValidity()) return;
        if (!provinceNames.has(province.value)) {
          setStatus('Elige una zona de la lista.', true);
          province.focus();
          return;
        }
        if (!serviceNames.has(service.value)) {
          setStatus('Elige un servicio de la lista.', true);
          service.focus();
          return;
        }
        if (receptionActive && timing.value && !timingNames.has(timing.value)) {
          setStatus('Elige un horario de la lista o deja ese campo vacío.', true);
          timing.focus();
          return;
        }
        const destination = destinationForProvince();
        if (!destination) {
          setStatus('No se ha podido preparar el contacto. Utiliza el WhatsApp de tu zona en el pie de página.', true);
          return;
        }
        const details = message.value.trim();
        const affectedChannels = receptionActive ? channels.value.trim() : '';
        const receptionTiming = receptionActive && timing.value ? timingNames.get(timing.value) : '';
        const issue = doorphoneActive && issueNames.get(doorphoneIssue.value);
        const scope = doorphoneActive && scopeNames.get(doorphoneScope.value);
        const lines = [
          'Hola, quiero hacer una consulta a Antenas Rapid.',
          `${province.value === 'francia' ? 'País' : 'Provincia'}: ${provinceNames.get(province.value)}`,
          `Localidad: ${locality.value.trim()}`,
          ...(phone && phone.value.trim() ? [`Teléfono de contacto: ${phone.value.trim()}`] : []),
          `Servicio: ${serviceNames.get(service.value)}`,
          ...(affectedChannels ? [`Canales: ${affectedChannels}`] : []),
          ...(receptionTiming ? [`Cuándo ocurre: ${receptionTiming}`] : []),
          ...(issue ? [`Qué ocurre: ${issue}`] : []),
          ...(scope ? [`Afecta a: ${scope}`] : []),
          ...(details ? [`Detalles: ${details}`] : [])
        ];
        destination.searchParams.set('text', lines.join('\n'));
        setStatus('Abriendo WhatsApp con tu consulta preparada…');
        // Preserve the original WhatsApp path even when the optional enquiry archive is unavailable.
        const capture=window.RapidCentral?.submitLead;
        if (!capture) { window.location.assign(destination.href); return; }
        navigating=true;
        let recording;
        try {
          recording=capture({province:province.value,locality:locality.value.trim(),phone:phone?.value.trim()||'',service:service.value,
            details,channels:affectedChannels,timing:receptionTiming||'',issue:issue||'',scope:scope||''});
        } catch { recording=false; }
        Promise.race([Promise.resolve(recording).catch(()=>false),new Promise(resolve=>setTimeout(resolve,600))])
          .finally(()=>{navigating=false;window.location.assign(destination.href);});

      });
      validateLocality();
      updateReceptionFields();
      updateDoorphoneFields();
      updateZoneStatus();
      contactForm.hidden = false;
    }
  }

  for (const block of document.querySelectorAll('[data-locality-search]')) {
    const input = block.querySelector('input');
    const groups = [...block.querySelectorAll('[data-letter-group]')];
    const count = block.querySelector('[role="status"]');
    const filter = () => {
      const term = normalize(input.value.trim());
      let visible = 0;
      for (const group of groups) {
        let matches = 0;
        for (const item of group.querySelectorAll('[data-town]')) {
          item.hidden = !normalize(item.dataset.town).includes(term);
          if (!item.hidden) {
            matches++;
            visible++;
          }
        }
        group.hidden = matches === 0;
      }
      count.textContent = visible
        ? `${visible} localidades en esta selección`
        : 'Sin coincidencias en esta selección. Consulta por teléfono tu localidad.';
    };
    input.addEventListener('input', filter);
    block.querySelectorAll('.alphabet a').forEach(a => a.addEventListener('click', () => {
      input.value = '';
      filter();
    }));
    filter();
  }

  const privacyKey = 'antenasrapid-cookie-info-v1';
  const notice = document.querySelector('[data-cookie-notice]');
  if (notice) {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(privacyKey) === 'hidden';
    } catch {}
    if (!dismissed) notice.hidden = false;

    const dismiss = notice.querySelector('[data-cookie-dismiss]');
    if (dismiss) {
      dismiss.addEventListener('click', () => {
        notice.hidden = true;
        try {
          localStorage.setItem(privacyKey, 'hidden');
        } catch {}
      });
    }
  }
})();

(() => {
  const bar = document.querySelector('.mobilebar');
  if (!bar || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
  const contacts = [...document.querySelectorAll('footer .regional-contact')].filter(row => row.querySelector('.regional-phone') && row.querySelector('.regional-whatsapp'));
  if (contacts.length !== 2) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'rapid-contact-sheet';
  dialog.id = 'rapid-mobile-contacts';
  dialog.setAttribute('aria-labelledby', 'rapid-contact-heading');
  dialog.innerHTML = '<header><h2 id="rapid-contact-heading">Contactar con el técnico</h2><button type="button" aria-label="Cerrar" autofocus>×</button></header>';
  for (const row of contacts.slice().reverse()) {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = row.querySelector('strong').textContent;
    const phone = row.querySelector('.regional-phone');
    const number = document.createElement('p');
    number.textContent = phone.textContent;
    const actions = document.createElement('div');
    for (const [source, label] of [[phone, 'Llamar'], [row.querySelector('.regional-whatsapp'), 'WhatsApp']]) {
      const link = document.createElement('a');
      link.href = source.href;
      link.textContent = label;
      link.setAttribute('aria-label', label + ' · ' + heading.textContent + ' · ' + number.textContent);
      actions.append(link);
    }
    section.append(heading, number, actions);
    dialog.append(section);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'rapid-contact-trigger';
  button.textContent = 'Contactar';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', dialog.id);
  button.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  const note = document.createElement('small');
  note.textContent = 'Preferimos WhatsApp. Déjanos un mensaje y nos pondremos en contacto contigo lo antes posible.';
  note.style.display = 'block';
  note.style.marginTop = '1rem';
  dialog.append(note);
  document.body.append(dialog);
  bar.replaceChildren(button);
})();
