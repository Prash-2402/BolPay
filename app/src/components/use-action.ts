// Runs one server action at a time with a busy flag and a plain message when it fails.
import { useState } from 'react';
import { ApiError } from '../api/client';

export function useAction() {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setMessage('');
    try { await fn(); } catch (e) { setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); } finally { setBusy(false); }
  };
  return { busy, message, setMessage, run };
}
