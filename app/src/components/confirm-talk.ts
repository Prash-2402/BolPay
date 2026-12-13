// Reads an amount out, listens for the answer and keeps going until there is a clear yes or no.
// shared/dialogue.js decides what counts as yes (rules 1-6); this only runs the talking.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTalk } from '../voice/use-talk';
import { micAllowed, trace } from '../voice/voice';
import { useSession } from '../state/session';
import { lineText, step } from '../../../shared/dialogue.js';
import { detectYesNo } from '../../../shared/nlu.js';
import { detectCommandFor } from '../../../shared/commands.js';
import { runCommand } from '../voice/navigate';

export type FirstYes = { utterance: string; lang: string } | null; // the first of two yeses, for an unusual bill (rule 6)
type Options = {
  onYes: (consentText: string, rupees: number, firstYes: FirstYes) => void;
  onNo: () => void;
  onOther?: (category: string) => void;     // asked for a different bill
  onAmount?: (rupees: number) => boolean;   // asked for a different recharge; false when there is no such plan
};

export function useConfirmTalk(lang: string, options: Options) {
  const talk = useTalk(lang);
  const opts = useRef(options); opts.current = options;
  const ctx = useRef<any>(null);
  const [state, setState] = useState('');

  const run = useCallback(async (first: any) => {
    const my = talk.begin();
    let r = first, quiet = 0;
    try {
      const canHear = await micAllowed().catch(() => false);
      while (talk.alive(my)) {
        const before = ctx.current, paying = ['CONFIRM_PAY', 'SHOCK_CONFIRM'].includes(r.ctx.state);
        const order = r.effects.find((e: any) => e.type === 'createOrder');
        if (order) { talk.stop(); opts.current.onYes(order.consentText, order.amount, order.firstYes); return; }
        useSession.getState().speakIn(r.ctx.lang);
        const stopped = r.ctx.state === 'IDLE' && r.say.length === 1; // "band karo"
        if (stopped || r.say.some((x: any) => x.key === 'cancelled')) {
          if (!(await talk.say(my, lineText(r.ctx.lang, { key: 'cancelled' }), r.ctx.lang))) return;
          talk.stop(); opts.current.onNo(); return;
        }
        if (before && r.ctx.intent && r.ctx.intent !== before.intent) { talk.stop(); opts.current.onOther?.(r.ctx.intent); return; }
        if (!paying) { talk.stop(); setState(before?.state ?? ''); return; } // not understood several times: wait for a tap
        if (before && r.ctx.amount !== before.amount && !opts.current.onAmount?.(r.ctx.amount)) {
          const back = step(before, { type: 'lang', lang: before.lang });
          r = { ...back, say: [{ key: 'amountUnclear' }, ...back.say] };
        }
        ctx.current = r.ctx; setState(r.ctx.state);
        const line = r.say.map((x: any) => lineText(r.ctx.lang, { ...x, varied: false })).join(' ');
        if (!(await talk.say(my, line, r.ctx.lang, r.ctx.slower))) return;
        if (!canHear) { trace('confirm: microphone not allowed'); talk.stop(); return; }
        const texts = await talk.listen(my);
        if (!texts) return;
        if (!texts.length && ++quiet >= 2) { talk.stop(); return; }
        if (texts.length) quiet = 0;
        // Only a plain "go somewhere" counts here, and never together with a yes.
        const command: any = texts.length && !detectYesNo(texts[0], r.ctx.lang) ? detectCommandFor(texts[0], r.ctx.lang) : null;
        if (command && (command.go && command.go !== 'recharge' || command.do === 'back' || command.do === 'stopPayments' || command.do === 'scam')) { talk.stop(); await runCommand(command); return; }
        r = step(r.ctx, texts.length ? { type: 'heard', text: texts[0] } : { type: 'silence' });
      }
    } catch (e) { trace('confirm: failed', String(e)); if (talk.alive(my)) talk.stop(); }
  }, [talk.begin, talk.alive, talk.say, talk.listen, talk.stop]);

  useEffect(() => () => talk.stop(), [talk.stop]);
  const tap = (action: 'yes' | 'no') => { if (ctx.current) run(step(ctx.current, { type: 'tap', action })); };
  // Tapping the strip: finish talking, or hear the question again and answer.
  const tapBar = () => { if (talk.mic === 'listening') talk.finish(); else if (ctx.current) run(step(ctx.current, { type: 'lang', lang: ctx.current.lang })); };
  // start: a fresh question, with nothing to compare it to.
  const start = useCallback((first: any) => { ctx.current = null; run(first); }, [run]);
  return { mic: talk.mic, partial: talk.partial, state, start, tap, tapBar, stop: talk.stop };
}
