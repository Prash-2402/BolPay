// Indian mobile numbers on screen: ten digits, shown as 98765 43210. A pasted +91 or 0 in front is dropped.
export const tenDigits = (text: string) => { const d = text.replace(/\D/g, ''); return (d.length > 10 ? d.replace(/^(91|0)/, '') : d).slice(0, 10); };
export const spaced = (digits: string) => (digits.length > 5 ? digits.slice(0, 5) + ' ' + digits.slice(5) : digits);
