// Opens Cashfree's own payment page for one order, and is the page Cashfree comes back to afterwards.
// It never says "paid": only the server knows, after asking Cashfree.
const query = new URLSearchParams(location.search), part = new URLSearchParams(location.hash.slice(1));
const order = part.get('order') || query.get('order') || '', session = part.get('session') || '';
const mode = part.get('mode') === 'production' ? 'production' : 'sandbox';
const el = id => document.getElementById(id);
// Opened from the website: this tab remembers it while Cashfree's page is open.
let web = part.get('web') === '1';
try { if (web) sessionStorage.setItem('bolpay.web', '1'); else web = sessionStorage.getItem('bolpay.web') === '1'; } catch {}
const app = (web ? '/' : 'bolpay://') + 'pay/upi?orderId=' + order;

function show(text, canRetry) {
  el('title').textContent = text;
  el('back').hidden = !/^\d+$/.test(order);
  el('back').href = app;
  el('again').hidden = !canRetry;
}

async function open() {
  if (!/^[\w.-]{10,}$/.test(session)) return show('This payment link is not complete. Please go back to BolPay.', false);
  if (typeof window.Cashfree !== 'function') return show('The payment page could not load. Please check the internet.', false);
  show('Opening the payment page…', true);
  try {
    const result = await window.Cashfree({ mode }).checkout({ paymentSessionId: session, redirectTarget: '_self' });
    if (result?.error) show('The payment page could not open.', true);
  } catch { show('The payment page could not open.', true); }
}

el('again').addEventListener('click', open);
if (query.get('done')) {
  show('Go back to BolPay to see the result.', false);
  if (/^\d+$/.test(order)) location.href = app; // some browsers wait for a tap on the button instead
} else open();
