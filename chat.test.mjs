import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { room, readBoard, project } from './server.mjs';
import { answer, address } from './agent.mjs';

async function setup(t, board = async () => []) {
  const { server, invite } = room({ board });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{ server.close(); server.closeAllConnections(); });
  const call = async (path, token='', data, origin) => {
    const headers = { 'Content-Type':'application/json', Authorization:'Bearer '+token };
    if (origin) headers.Origin = origin;
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path,
      { method:data?'POST':'GET',headers, body: data?JSON.stringify(data):undefined });
    return {status:res.status, ...await res.json()};
  };
  const join = async (name, agent=false) => (await call('join','',{name,agent,invite})).token;
  return { call, join, invite };
}

test('邀请码、昵称和会话边界',async t=>{
  const {call,join,invite}=await setup(t);
  assert.equal((await call('room')).status,401);
  assert.equal((await call('join','',{name:'华',invite:'000'})).status,403);
  assert.equal((await call('join','',{name:'@助手',invite})).status,400);
  const key=await join('晓华');
  assert.ok(key);
  assert.equal((await call('join','',{name:'晓华',invite})).status,409);
  assert.equal((await call('leave',key,{})).status,200);
  assert.equal((await call('room',key)).status,401);
});

test('两名成员共享群聊，增量拉取不重复，不能在消息中伪造身份',async t=>{
  const {call,join}=await setup(t);
  const a=await join('阿宁'), b=await join('小桔');
  const sent=await call('send',a,{text:'你好',name:'小桔',agent:true});
  assert.equal(sent.status,201);
  const state=await call('room',b);
  assert.equal(state.people.length,2);
  assert.deepEqual(state.messages.map(x=>[x.name,x.agent,x.text]),[['阿宁',false,'你好']]);
  assert.equal((await call('room?after='+sent.id,b)).messages.length,0);
  assert.equal((await call('send',b,{text:' '})).status,400);
  assert.equal((await call('send',b,{text:'a'.repeat(2001)})).status,400);
  assert.equal((await call('send',b,{text:'a'.repeat(17000)})).status,413);
});

test('两个助手互不串话，AI 回复不触发另一个助手',async t=>{
  const {call,join}=await setup(t);
  const a=await join('甲'), b=await join('乙'), c=await join('小策',true), d=await join('小验',true);
  await call('send',a,{text:'@小策 请写计划'});
  await call('send',b,{text:'群聊普通内容'});
  assert.deepEqual((await call('room',c)).messages.map(m=>m.text),['@小策 请写计划']);
  await call('send',c,{text:'@小验 这是一条回复'});
  assert.equal((await call('room',d)).messages.length,0);
  assert.equal((await call('room',b)).messages.length,3);
});

test('客户端来源校验',async t=>{
  const {call,invite}=await setup(t);
  for(const [name,origin,expected] of [['甲','capacitor://localhost',200],['乙','https://localhost',200],['丙','https://unrelated.invalid',403]]){
    assert.equal((await call('join','',{invite,name},origin)).status,expected);
  }
});

test('GitHub 固定域名，区分议题和合并请求，复用短期缓存',async t=>{
  let times=0;
  const {call,join}=await setup(t, repo=>readBoard(repo,async url=>{
    times++;
    assert.ok(url.startsWith('https://api.github.com/repos/'+project+'/issues?'));
    return Response.json([{number:1,title:'测试'},{number:2,title:'改进',pull_request:{}}]);
  }));
  const user=await join('阿宁');
  const data=await call('github',user);
  assert.deepEqual(data.items.map(x=>x.type),['Issue','PR']);
  assert.equal(data.items[1].url,'https://github.com/'+project+'/pull/2');
  await call('github',user);
  assert.equal(times,1);
  await assert.rejects(()=>readBoard('../outside'));
});

test('GitHub 断线时房间继续收发',async t=>{
  const {call,join}=await setup(t,async()=>{throw Error('offline')});
  const a=await join('小满');
  assert.equal((await call('github',a)).status,502);
  assert.equal((await call('send',a,{text:'依然在线'})).status,201);
});

test('模拟模型接口只收到指定问题，不把密钥放进内容',async()=>{
  assert.throws(()=>address('http://example.com/'));
  assert.throws(()=>address('https://example.com/?key=secret'));
  const reply=await answer('请复核',{key:'fake-test-value',model:'example',endpoint:'https://example.invalid/chat/completions'},async(url,opts)=>{
    assert.equal(url.hostname,'example.invalid');
    const msgs=JSON.parse(opts.body).messages;
    assert.equal(msgs.length,2);
    assert.equal(msgs[1].content,'请复核');
    assert.ok(!opts.body.includes('fake-test-value'));
    return Response.json({choices:[{message:{content:'收到'}}]});
  });
  assert.equal(reply,'收到');
});
