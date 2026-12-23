import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { networkInterfaces } from 'node:os';

export const project = 'Rschachlsj/gongchuang-chat';
const names = /^[\p{L}\p{N}_-]{1,16}$/u;
const repos = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/;
const code = () => randomBytes(6).toString('hex').toUpperCase();
const allowed = new Set(['capacitor://localhost', 'https://localhost']);

export async function readBoard(repo, get = fetch) {
  if (!repos.test(repo)) throw Error('仓库名无效');
  const response = await get('https://api.github.com/repos/' + repo + '/issues?state=open&per_page=15', {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'gongchuang-chat' },
    signal: AbortSignal.timeout(9000), redirect: 'error'
  });
  if (!response.ok) throw Error('读取失败');
  return (await response.json()).map(item => {
    const type = item.pull_request ? 'PR' : 'Issue';
    return { number: item.number, title: item.title, type,
      url: 'https://github.com/' + repo + (type === 'PR' ? '/pull/' : '/issues/') + item.number };
  });
}

export function room({ repo = project, invite = code(), board = readBoard } = {}) {
  if (!repos.test(repo)) throw Error('GC_REPO 需要填写 组织或用户名/仓库名');
  const sessions = new Map();
  const messages = [];
  let id = 0;
  let cached;
  let expires = 0;
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    const reply = (status, value) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(value));
    };
    const error = (status, text) => reply(status, { error:text });
    try {
      const url = new URL(req.url, 'http://localhost');
      const origin = req.headers.origin;
      if (allowed.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
        res.setHeader('Vary','Origin');
      } else if (origin && !['http://' + req.headers.host,'https://' + req.headers.host].includes(origin)) {
        return error(403,'不接受跨站请求');
      }
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      const route = req.method + ' ' + url.pathname;
      if (route === 'GET /' || route === 'GET /index.html') {
        const page = await readFile(new URL('index.html',import.meta.url));
        res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
        return res.end(page);
      }
      let body = {};
      if (req.method === 'POST') {
        if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return error(415,'需要 JSON');
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16384) return error(413,'消息太长');
          chunks.push(chunk);
        }
        body = JSON.parse(Buffer.concat(chunks).toString());
        if (!body || typeof body !== 'object') return error(400,'请求内容无效');
      }
      const now = Date.now();
      for (const [token, s] of sessions) if (now - s.last > 30 * 60_000) sessions.delete(token);
      if (route === 'POST /api/join') {
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (body.invite !== invite) return error(403,'邀请码不正确或房间已重启');
        if (!names.test(name)) return error(400,'昵称限 1 至 16 个汉字、字母、数字、短横线或下划线');
        if ([...sessions.values()].some(s => s.name === name && now - s.last < 20000)) return error(409,'昵称已在线，请换个名字或稍后再试');
        if (sessions.size >= 100) return error(429,'房间已满');
        for (const [k,s] of sessions) if (s.name === name) sessions.delete(k);
        const token = randomBytes(24).toString('hex');
        sessions.set(token,{ name, agent:body.agent === true, last:now, sent:0 });
        return reply(200,{ token, repo, cursor:id });
      }
      const token = (req.headers.authorization || '').replace(/^Bearer /,'');
      const me = sessions.get(token);
      if (!me) return error(401,'会话已失效，请重新加入');
      me.last = now;
      if (route === 'POST /api/leave') {
        sessions.delete(token);
        return reply(200,{ ok:true });
      }
      if (route === 'GET /api/room') {
        const after = Number(url.searchParams.get('after') || 0);
        const people = [...sessions.values()].filter(s => now - s.last < 20000)
          .map(({name, agent}) => ({name, agent}));
        const visible = messages.filter(m => m.id > after && (!me.agent ||
          (!m.agent && m.text.startsWith('@' + me.name + ' '))));
        return reply(200,{ people, messages:visible, cursor:id });
      }
      if (route === 'POST /api/send') {
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text || text.length > 2000) return error(400,'消息限 1 至 2000 字符');
        if (now - me.sent < 350) return error(429,'发言太快，请稍等');
        me.sent = now;
        const message = { id:++id, name:me.name, agent:me.agent, text, time:now };
        messages.push(message);
        if (messages.length > 100) messages.shift();
        return reply(201,{ id });
      }
      if (route === 'GET /api/github') {
        if (!cached || now >= expires) {
          expires = now + 60000;
          cached = Promise.resolve().then(() => board(repo));
        }
        try { return reply(200, { items:await cached, repo }); }
        catch { return error(502,'暂时无法读取 GitHub，请稍后再试。群聊仍可用。'); }
      }
      return error(404,'未找到');
    } catch { if (!res.headersSent) error(400,'请求格式有误'); }
  });
  return { server, invite };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lan = process.argv.includes('--lan');
  const port = Number(process.env.PORT || 8787);
  const {server, invite} = room({repo: process.env.GC_REPO || project});
  server.on('error', () => { console.error('启动失败，请检查端口是否已占用。'); process.exitCode = 1; });
  server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log('\n共创chat   http://127.0.0.1:' + port + '\n本次邀请码   ' + invite);
    if (lan) {
      console.log('仅限可信局域网短时体验，HTTP 明文。请勿暴露到公网。');
      for (const nic of Object.values(networkInterfaces()).flat()) {
        if (nic.family === 'IPv4' && !nic.internal) console.log('局域网候选地址   http://' + nic.address + ':' + port);
      }
    }
    console.log('房间仅保留最近 100 条消息，关闭后清空。按 Ctrl+C 结束。\n');
  });
}
