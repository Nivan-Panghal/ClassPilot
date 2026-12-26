/* ClassPilot institute-specific website enquiry widget.
   Install the generated script snippet from Workspace → Integrations. */
(() => {
  const script = document.currentScript;
  if (!script || !script.src || script.dataset.classpilotLoaded === 'true') return;
  const organizationId = script.dataset.organizationId || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
    console.error('[ClassPilot] Missing or invalid data-organization-id. Generate a fresh embed snippet in your institute workspace.');
    return;
  }
  script.dataset.classpilotLoaded = 'true';
  const origin = new URL(script.src, document.baseURI).origin;
  const mount = () => {
    if (!document.body || document.getElementById('classpilot-enquiry-launcher')) return;
    const button = document.createElement('button');
    button.id = 'classpilot-enquiry-launcher';
    button.type = 'button';
    button.textContent = 'Enquire';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'classpilot-enquiry-frame');
    button.setAttribute('aria-label', 'Open institute enquiry form');
    Object.assign(button.style, {
      position: 'fixed', bottom: '20px', right: '20px', zIndex: '2147483000',
      background: '#397df1', color: '#fff', border: '0', borderRadius: '24px',
      padding: '13px 21px', font: '600 14px system-ui,sans-serif',
      cursor: 'pointer', boxShadow: '0 8px 28px rgba(0,0,0,.24)'
    });

    const frame = document.createElement('iframe');
    frame.id = 'classpilot-enquiry-frame';
    frame.title = 'Institute admissions enquiry form';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = origin + '/enquire/' + encodeURIComponent(organizationId);
    frame.hidden = true;
    Object.assign(frame.style, {
      position: 'fixed', bottom: '78px', right: '20px',
      width: 'min(400px, calc(100vw - 32px))',
      height: 'min(620px, calc(100vh - 100px))',
      border: '1px solid #303c50', borderRadius: '16px',
      zIndex: '2147482999', background: '#111722',
      boxShadow: '0 16px 48px rgba(0,0,0,.28)'
    });

    const setOpen = (open) => {
      frame.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close institute enquiry form' : 'Open institute enquiry form');
      button.textContent = open ? 'Close' : 'Enquire';
    };
    button.addEventListener('click', () => setOpen(frame.hidden));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !frame.hidden) setOpen(false);
    });
    document.body.append(frame, button);
  };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
})();
