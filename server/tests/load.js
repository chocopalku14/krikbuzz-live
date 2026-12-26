const WebSocket = require('ws');

(async () => {
  const base = process.argv[2] || 'http://localhost:5000';
  const N = 50;
  const SECONDS = 20;
  const m = await (await fetch(`${base}/api/matches/demo`)).json();
  const since = m.recent.length ? m.recent[m.recent.length - 1].seq : 0;
  const url = `${base.replace(/^http/, 'ws')}/ws?matchId=demo&since=${since}`;

  const results = [];
  let open = 0;
  for (let i = 0; i < N; i++) {
    const seqs = [];
    results.push(seqs);
    const ws = new WebSocket(url);
    ws.on('open', () => { open += 1; });
    ws.on('message', (d) => { const b = JSON.parse(d); if (b.type === 'ball') seqs.push(b.seq); });
    ws.on('error', (e) => console.error('client error:', e.message));
  }

  setTimeout(() => {
    const ref = results[0];
    const same = results.every((s) => s.length === ref.length && s.every((v, i) => v === ref[i]));
    const contiguous = ref.every((v, i) => i === 0 || v === ref[i - 1] + 1);
    console.log(`connected: ${open}/${N}`);
    console.log(`balls per client: ${ref.length}`);
    console.log(`every client got the same balls: ${same}`);
    console.log(`seq has no gaps: ${contiguous}`);
    process.exit(0);
  }, SECONDS * 1000);
})();