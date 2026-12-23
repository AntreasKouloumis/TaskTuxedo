// Turns what was said into objectives, with plain rules: no model, no network.
(function (root) {
  const L = root.Logic;
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const WHEN = [
    ['hour', '(?:with)?in (?:the|an|one|1)(?: next)? hour|(?:for |by )?(?:the )?next hour|this hour|immediately|immediate|right now|right away|asap|as soon as possible|urgent(?:ly)?|now'],
    ['day', '(?:by |before |until )?(?:the )?end of (?:the |this )?day|(?:by |for )?(?:today|tonight)'],
    ['next week', '(?:by |for |some ?time )?next week'],
    ['week', '(?:by |before |until )?(?:the )?end of (?:the |this )?week|(?:with)?in (?:the|a|one) week|(?:by |for |some ?time )?this week'],
    ['month', '(?:by |before |until )?(?:the )?end of (?:the |this )?month|(?:with)?in (?:the|a|one) month|(?:for |some ?time )?this month|long game'],
    ['tomorrow', '(?:by |for )?tomorrow'],
    ['weekday', `(?:by |on |for |this )?(?:${DAYS.join('|')})`],
  ];
  const GAP = '[\\s,]*';
  const ends = WHEN.map(([name, words]) => [name, new RegExp(`(?:^|[\\s,]+)(${words})${GAP}$`, 'i'), new RegExp(`^${GAP}(${words})(?=[\\s,]|$)${GAP}`, 'i')]);

  // "next" starts another objective, except in "next week", "next to" or "the next train"
  const NEXT = /[\s,]*(?<!\b(?:the|my|your|our|his|her|their|very|a|this|for|by|sometime|time)\s)\b(?:and\s+)?next\b(?!\s+(?:hour|day|week|weekend|month|year|to|time|door|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b)(?:\s+(?:objective|task|one)\b)?[\s,:]*/i;
  // A full stop counts only after a word, so "3.5" and "Dr. Smith" stay whole
  const STOP = /(?<=[a-z0-9]{3,}|\b(?:it|up|in|me|us))[.;!?]+(?:\s+|$)/i;

  function dueOf(name, words, now) {
    const today = new Date(now).getDay();
    if (name === 'tomorrow') return L.endOfDay(now, 1);
    if (name === 'next week') return L.endOfDay(now, ((7 - today) % 7) + 7);
    if (name === 'weekday') return L.endOfDay(now, (DAYS.findIndex((d) => words.toLowerCase().endsWith(d)) - today + 7) % 7 || 7);
    return L.dueFor(name, now);
  }

  /** Takes a time off the end or the start of a phrase. */
  function takeWhen(text, now) {
    for (const side of [1, 2]) for (const rule of ends) {
      const m = text.match(rule[side]);
      if (!m) continue;
      const rest = side === 1 ? text.slice(0, m.index) : text.slice(m[0].length);
      return { rest: rest.trim(), due: dueOf(rule[0], m[1], now) };
    }
    return { rest: text, due: null };
  }

  function clean(text) {
    let t = text.replace(/(?<![\w'-])(?:u+h+|u+m+|e+r+m*|h+m+|you know)(?![\w'-])[\s,]*/gi, ' ').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
    // The same short word twice in a row is a stutter
    t = t.replace(/\b(the|a|an|to|i|and|my|for|in|on|of)(\s+\1\b)+/gi, '$1');
    const lead = /^[\s,]*(?:okay|ok|so|and|also|then|well|please|(?:i|we) (?:need|have|want|got) to|i(?:'ve| have) got to|i (?:should|must|gotta)|(?:please )?remind me to|don't (?:let me )?forget to|remember to|add)(?=[\s,])[\s,]*/i;
    while (lead.test(t)) t = t.replace(lead, '');
    return t.replace(/^[\s,]+|[\s,.;!?]+$/g, '');
  }
  const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function phrase(raw, now) {
    let due = null, text = '';
    // "no wait" replaces what came before it, or only its time
    for (const part of raw.split(/[\s,]*\b(?:no,? wait|no,? actually|scratch that)\b[\s,]*/i)) {
      const t = takeWhen(clean(part), now);
      if (t.due) due = t.due;
      const rest = clean(t.rest);
      if (rest) text = rest;
    }
    const secret = text.match(/^(?:new |add )?(?:a )?secret objective[\s,:]+(.+)/i);
    if (secret) return { secret: upper(secret[1]) };
    return { text: upper(text), due };
  }

  /** Every objective in one dictation. [due] is null when no time was said, and a time alone has an empty text. */
  function parse(said, now) {
    return said.split(NEXT).flatMap((x) => x.split(STOP)).map((x) => phrase(x, now)).filter((x) => x.text || x.due || x.secret);
  }

  root.Speech = { parse, clean };
})(globalThis);
