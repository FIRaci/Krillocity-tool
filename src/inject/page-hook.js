(function () {
  'use strict';

  const ORIG_FETCH = window.fetch;
  if (!ORIG_FETCH || window.__krillToolHooked) return;
  window.__krillToolHooked = true;

  const buffer = [];
  let clientReady = false;

  function emit(type, payload) {
    const msg = { source: 'KRILL_TOOL_PAGE', type, payload };
    if (!clientReady && (type === 'LINEUP' || type === 'RESULTS')) {
      buffer.push(msg);
      if (buffer.length > 30) buffer.shift();
    }
    window.postMessage(msg, '*');
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== 'KRILL_TOOL_ISOLATED') return;
    if (event.data.type === 'READY') {
      clientReady = true;
      while (buffer.length) window.postMessage(buffer.shift(), '*');
    }
  });

  function readPromptText() {
    const candidates = document.querySelectorAll('p.kr-prompt');
    for (const el of candidates) {
      if (el.closest('.kb-card-wait, [aria-hidden="true"]')) continue;
      const txt = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (txt) return txt;
    }
    return '';
  }

  function parseRoomRace(url) {
    try {
      const u = new URL(url, window.location.origin);
      const rawRace = u.searchParams.get('race');
      const parsed = rawRace !== null && /^\d+$/.test(rawRace) ? Number(rawRace) : -1;
      return { room: u.searchParams.get('room') || 'default', race: parsed };
    } catch {
      return { room: 'default', race: -1 };
    }
  }

  async function extractSubmittedWord(req, init) {
    try {
      let bodyText = typeof init?.body === 'string' ? init.body : '';
      if (!bodyText && req && typeof req !== 'string' && typeof req.clone === 'function') {
        bodyText = await req.clone().text();
      }
      return bodyText ? JSON.parse(bodyText).answer || '' : '';
    } catch {
      return '';
    }
  }

  window.fetch = function (...args) {
    const req = args[0];
    const init = args[1];
    const url = typeof req === 'string' ? req : req?.url || '';
    const isAnswerCall = url.includes('/api/krillion') && url.includes('/answer');
    const isLineupCall = url.includes('/api/krillion/blitz/lineup');
    const isResultsCall = url.includes('/api/krillion/blitz/results');

    // Pass non-game requests straight through; attach no-op handler on p so AdBlock-blocked
    // fire-and-forget ad/tracker fetches don't log false Errors against our extension.
    if (!isAnswerCall && !isLineupCall && !isResultsCall) {
      const p = ORIG_FETCH.apply(this, args);
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return p;
    }

    const promptAtRequest = isAnswerCall ? readPromptText() : '';
    const submittedPromise = isAnswerCall ? extractSubmittedWord(req, init) : null;
    const fetchPromise = ORIG_FETCH.apply(this, args);

    fetchPromise
      .then((response) => {
        if (!response) return;
        if (isLineupCall && response.ok) {
          const meta = parseRoomRace(url);
          response.clone().json().then((data) => {
            if (data && Array.isArray(data.prompts)) emit('LINEUP', { ...meta, prompts: data.prompts });
          }).catch(() => {});
        } else if (isResultsCall && response.ok) {
          const meta = parseRoomRace(url);
          response.clone().json().then((data) => {
            if (data && Array.isArray(data.rows)) emit('RESULTS', { ...meta, rows: data.rows });
          }).catch(() => {});
        } else if (isAnswerCall) {
          Promise.all([submittedPromise, response.clone().json().catch(() => null)])
            .then(([submittedWord, data]) => {
              emit('ANSWER_RESULT', {
                submittedWord,
                promptText: promptAtRequest,
                status: response.status,
                ...(data && typeof data === 'object'
                  ? data
                  : { accepted: false, reason: response.status === 429 ? 'too fast' : '' })
              });
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    return fetchPromise;
  };
})();
