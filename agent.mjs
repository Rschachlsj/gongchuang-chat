import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

export function address(raw, model = false) {
  const url = new URL(raw);
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username || url.password || url.search || url.hash || (!model && url.pathname !== '/')) {
    throw Error('请使用 HTTPS 地址，本机测试可用 http://127.0.0.1');
  }
  return url;
}

export async function answer(prompt, config, get = fetch) {
  const endpoint = address(config.endpoint, true);
  const response = await get(endpoint, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(60000),
    headers:{'Content-Type':'application/json', Authorization:'Bearer ' + config.key},
    body: JSON.stringify({model:config.model, stream:false, messages:[
      {role:'system', content:'你是项目群的协作助手。用简洁中文回复。仅提供建议，不能执行操作，不得声称操作已经完成。'},
      {role:'user', content:prompt}
    ]})
  });
  if (!response.ok) throw Error('服务拒绝请求');
  const text = (await response.json()).choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw Error('没有回复');
  return text.trim().slice(0,2000);
}

async function main() {
  const env = process.env;
  const base = address(env.GC_ROOM || 'http://127.0.0.1:8787').origin;
  const name = env.GC_NAME || '小策';
  const config = { key:env.GC_AI_KEY, model:env.GC_MODEL, endpoint:env.GC_AI_URL };
  if (!config.key || !config.model || !config.endpoint || !env.GC_INVITE) {
    throw Error('请先按 README 配置 GC_INVITE、GC_MODEL、GC_AI_URL 和 GC_AI_KEY。');
  }
  const target = address(config.endpoint,true).origin;
  let token = '';
  const request = async (path, data) => {
    const res = await fetch(base + '/api/' + path,{
      method:data ? 'POST' : 'GET', redirect:'error', signal:AbortSignal.timeout(9000),
      headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'},
      body: data ? JSON.stringify(data) : undefined
    });
    if (!res.ok) throw Error('房间请求失败，状态码 ' + res.status);
    return res.json();
  };
  const session = await request('join',{ name, invite:env.GC_INVITE, agent:true });
  token = session.token;
  let cursor = session.cursor;
  const rl = createInterface({ input:process.stdin,output:process.stdout });
  const safe = text => text.replace(/[\p{Cc}\p{Cf}]/gu,' ');
  const heartbeat = setInterval(() => request('room?after=' + cursor).catch(() => {}),10000);
  console.log('@' + name + ' 已上线。只处理新收到的点名消息。输入 y 确认，其他输入跳过。');
  try {
    while (true) {
      const state = await request('room?after=' + cursor);
      cursor = state.cursor;
      for (const msg of state.messages) {
        if (msg.agent || !msg.text.startsWith('@' + name + ' ')) continue;
        const prompt = msg.text.slice(name.length + 2).trim();
        console.log('\n' + safe(msg.name) + ' 提问\n' + safe(prompt));
        if (await rl.question('将这段提问发送给 ' + target + '？[y/N] ') !== 'y') continue;
        try {
          const reply = await answer(prompt,config);
          console.log('\n待发送的回复\n' + safe(reply));
          if (await rl.question('把这条回复发回群里？[y/N] ') === 'y') await request('send',{text:reply});
        } catch { console.error('本次请求未完成，请检查模型配置或房间状态。'); }
      }
      await sleep(1800);
    }
  } finally {
    clearInterval(heartbeat);
    rl.close();
    await request('leave',{}).catch(() => {});
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
