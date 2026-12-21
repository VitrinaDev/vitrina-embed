// A mocked Vitrina API for the inline booking demo: replaces `fetch` for the
// demo's API host only. Nothing here ships (the package publishes `dist/`).
//
// The agenda is generated from today: a 21-day horizon, closed Sundays, a short
// Saturday, taken hours, and a day that is fully booked.
//
// Scenarios (`?scenario=`): fail (availability errors until «Reintentar» is
// pressed twice), empty (no free hour in the horizon), unconfigured (no
// schedule), off (booking disabled: the block draws nothing), taken (the first
// confirm loses the hour), slow (every answer takes 1.5 s).
(function () {
  const API = 'https://api.demo.vitrina.test/api/v1';
  const params = new URLSearchParams(location.search);
  const scenario = params.get('scenario') || 'ok';
  const TZ = 'America/Santiago';
  const HORIZON_DAYS = 21;
  const realFetch = window.fetch.bind(window);
  const pad = (n) => String(n).padStart(2, '0');

  /** The offset Santiago is on at `date`, e.g. "-03:00". */
  function offsetAt(date) {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
      .formatToParts(date)
      .find((p) => p.type === 'timeZoneName').value;
    return (/GMT([+-]\d{2}:\d{2})/.exec(name) || [])[1] || '+00:00';
  }
  function dealerDay(date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }

  const booked = new Map(); // token → appointment
  const takenByVisitor = new Set();
  let seq = 41;
  let failures = scenario === 'fail' ? 2 : 0;
  let loseFirst = scenario === 'taken';

  function slots() {
    if (scenario === 'unconfigured') return [];
    const out = [];
    const now = new Date();
    for (let i = 0; i < HORIZON_DAYS; i += 1) {
      const date = new Date(now.getTime() + i * 86400000);
      const day = dealerDay(date);
      const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
      if (weekday === 0) continue; // closed on Sundays
      if (i === 0) continue; // today is inside the notice
      const offset = offsetAt(date);
      const hours = weekday === 6 ? ['10:00', '10:45', '11:30', '12:15'] : ['10:00', '10:45', '11:30', '12:15', '15:00', '15:45', '16:30', '17:15', '18:00'];
      hours.forEach((time, index) => {
        const startsAt = `${day}T${time}:00${offset}`;
        const end = new Date(new Date(startsAt).getTime() + 45 * 60000);
        const endTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(end);
        const full = i === 4; // one fully booked day
        const taken = full || scenario === 'empty' || (i + index) % 4 === 1 || takenByVisitor.has(startsAt);
        out.push({ startsAt, endsAt: `${day}T${endTime}:00${offset}`, label: `${day} ${time}`, labelLong: `${day} ${time}`, available: !taken });
      });
    }
    return out;
  }

  const json = (status, data) =>
    new Response(JSON.stringify(status < 400 ? { data } : data), { status, headers: { 'Content-Type': 'application/json' } });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function handle(url, init) {
    const u = new URL(url);
    const path = u.pathname.replace('/api/v1', '');
    const method = (init && init.method) || 'GET';
    await wait(scenario === 'slow' ? 1500 : 180);

    if (path === '/widget/config') {
      const config = { theme: { accent: params.get('accent') || '#c2410c' }, locale: 'es' };
      if (scenario !== 'off') config.bookingEnabled = true;
      if (params.get('font')) config.font = params.get('font');
      return json(200, config);
    }
    if (path === '/widget/appointments/availability') {
      if (failures > 0) {
        failures -= 1;
        return json(503, { error: { message: 'unavailable' } });
      }
      return json(200, {
        configured: scenario !== 'unconfigured',
        timezone: TZ,
        slots: slots(),
        horizon_end: new Date(Date.now() + HORIZON_DAYS * 86400000).toISOString(),
        booking_horizon_days: HORIZON_DAYS,
      });
    }
    if (path === '/widget/appointments' && method === 'POST') {
      const body = JSON.parse(init.body);
      console.info('[demo] POST /widget/appointments', body);
      if (loseFirst) {
        loseFirst = false;
        takenByVisitor.add(body.starts_at);
        return json(400, { error: { message: 'slot taken', details: { reason: 'slot_taken' } } });
      }
      seq += 1;
      const appointment = {
        displayId: `A-${seq}`,
        status: 'scheduled',
        startsAt: body.starts_at,
        endsAt: body.ends_at,
        vehicleId: null,
        customerName: body.name,
        notes: null,
      };
      const token = `bkt_demo_${seq}_${Math.random().toString(36).slice(2)}`;
      booked.set(token, appointment);
      takenByVisitor.add(body.starts_at);
      try {
        sessionStorage.setItem('vitrina-demo-booked', JSON.stringify([...booked]));
      } catch (e) {}
      return json(201, { appointment, managementToken: token });
    }
    const one = /^\/widget\/appointments\/([^/]+)$/.exec(path);
    if (one) {
      const token = decodeURIComponent(one[1]);
      const appointment = booked.get(token);
      if (!appointment) return json(404, { error: { message: 'not found' } });
      if (method === 'DELETE') {
        appointment.status = 'cancelled';
        takenByVisitor.delete(appointment.startsAt);
      }
      return json(200, appointment);
    }
    // The chat widget next to it (`?chat=1`): just enough to boot.
    if (path === '/widget/conversations') return json(200, { visitorToken: 'vt_demo', conversationExternalId: 'web:demo', expiresAt: new Date(Date.now() + 86400000).toISOString() });
    if (path === '/widget/messages') {
      return method === 'POST'
        ? json(202, { status: 'accepted', visitorToken: 'vt_demo', conversationExternalId: 'web:demo' })
        : json(200, { messages: [], conversation: null });
    }
    if (path === '/widget/stream') {
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(': connected\n\n'));
          if (init && init.signal) init.signal.addEventListener('abort', () => { try { controller.close(); } catch (e) {} });
        },
      });
      return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    }
    return json(404, { error: { message: 'not found' } });
  }

  // Visits booked earlier in this tab survive a reload, like a real server.
  try {
    for (const [token, appointment] of JSON.parse(sessionStorage.getItem('vitrina-demo-booked') || '[]')) booked.set(token, appointment);
  } catch (e) {}

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input.url;
    return url.startsWith(API) ? handle(url, init) : realFetch(input, init);
  };
  window.__vitrinaDemoApi = API;
})();
