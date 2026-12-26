const { WebSocketServer } = require('ws');
const Ball = require('./models/Ball');

const rooms = new Map(); // matchId -> Set of clients

function sendBall(client, ball) {
  if (ball.seq <= client.lastSeq) return; // never send duplicates or old balls
  client.lastSeq = ball.seq;
  if (client.ws.readyState === 1) {
    client.ws.send(JSON.stringify({ type: 'ball', ...ball }));
  }
}

function broadcast(matchId, ball) {
  const room = rooms.get(matchId);
  if (!room) return;
  for (const client of room) {
    if (client.buffering) client.queue.push(ball); // still replaying: hold live balls
    else sendBall(client, ball);
  }
}

// other events: chat, commentary, over_scored
function broadcastEvent(matchId, payload) {
  const room = rooms.get(matchId);
  if (!room) return;
  const msg = JSON.stringify(payload);
  for (const client of room) {
    if (!client.buffering && client.ws.readyState === 1) client.ws.send(msg);
  }
}

function attachWs(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const params = new URL(req.url, 'http://localhost').searchParams;
    const matchId = params.get('matchId') || 'demo';
    const since = Number(params.get('since')) || 0;

    if (matchId !== 'demo') return ws.close(1008, 'Unknown match');

    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    const client = { ws, buffering: true, queue: [], lastSeq: since };
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(client);
    ws.on('close', () => rooms.get(matchId)?.delete(client));
    ws.on('error', () => {});

    try {
      // 1) replay every missed ball, in order
      const missed = await Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean();
      for (const b of missed) {
        const { _id, __v, ...ball } = b;
        sendBall(client, ball);
      }
      // 2) then the live balls that arrived while replaying
      for (const b of client.queue) sendBall(client, b);
      client.queue = [];
      client.buffering = false;
    } catch (err) {
      console.error('ws replay error:', err.message);
      ws.close(1011, 'Server error');
    }
  });

  // keep connections alive through proxies, drop dead ones
  setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 25000);

  return { broadcast, broadcastEvent };
}

module.exports = { attachWs };