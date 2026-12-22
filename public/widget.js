/* Local ClassPilot enquiry widget. Install using a script tag on a test site. */
(() => {
  const script = document.currentScript;
  if (!script || !script.src) return;
  const origin = new URL(script.src).origin;
  const button = document.createElement('button');
  button.textContent = 'Enquire';
  button.setAttribute('aria-expanded', 'false');
  Object.assign(button.style, {position:'fixed',bottom:'20px',right:'20px',zIndex:'9999',background:'#397df1',color:'white',border:'0',borderRadius:'24px',padding:'12px 20px',font:'600 14px system-ui',cursor:'pointer'});
  const frame = document.createElement('iframe');
  frame.title = 'ClassPilot enquiry form';
  Object.assign(frame.style, {position:'fixed',bottom:'76px',right:'20px',width:'min(380px, calc(100vw - 40px))',height:'min(560px, calc(100vh - 100px))',border:'1px solid #303c50',borderRadius:'14px',zIndex:'9998',display:'none',background:'#111722'});
  button.addEventListener('click', () => {
    const open = frame.style.display === 'none';
    if (open && !frame.src) frame.src = origin + '/enquire';
    frame.style.display = open ? 'block' : 'none';
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Close' : 'Enquire';
  });
  document.body.append(frame, button);
})();
