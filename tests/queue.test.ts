import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TaskQueue, type SaveTask } from '../src/queue.ts';
const input = {
  settings: {serverUrl:'https://immich.test',albumId:'',saveSource:false},
  selection: {srcUrl:'https://img.test/image.png',pageUrl:'https://page.test/post'},
};
function storage(initial: SaveTask[] = []) {
  let data = structuredClone(initial);
  return {read:async()=>structuredClone(data),write:async(tasks:SaveTask[])=>{data=structuredClone(tasks);}};
}

test('persists queued tasks, processes FIFO, records failure, and retries without losing history', async()=>{
  const store=storage();
  let release!:()=>void;
  const blocked=new Promise<void>(resolve=>{release=resolve;});
  const started:string[]=[];
  let fail=true;
  const queue=new TaskQueue(store,async(task,progress)=>{
    started.push(task.id);
    await progress('uploading');
    if(started.length===1) await blocked;
    if(task.id===second.id && fail) throw new Error('offline');
    return {state:'success',message:'Saved'};
  });
  const first=await queue.add(input);
  const second=await queue.add(input);
  const running=queue.drain();
  await new Promise(resolve=>setImmediate(resolve));
  const third=await queue.add(input);
  await queue.clearCompleted();
  assert.deepEqual(started,[first.id]);
  assert.deepEqual((await store.read()).map(t=>t.state),['uploading','queued','queued']);
  release(); await running;
  assert.deepEqual(started,[first.id,second.id,third.id]);
  assert.deepEqual((await store.read()).map(t=>t.state),['success','error','success']);
  assert.equal((await store.read())[1].message,'offline');
  fail=false;
  await queue.retry(second.id); await queue.drain();
  assert.equal((await store.read())[1].state,'success');
  await queue.clearCompleted();
  assert.deepEqual(await store.read(),[]);
});

test('a new worker resumes interrupted tasks from durable storage but never reruns completed tasks',async()=>{
  const store=storage();
  const queue=new TaskQueue(store,async()=>({state:'success',message:'done'}));
  const first=await queue.add(input); const second=await queue.add(input);
  const tasks=await store.read(); tasks[0].state='uploading'; tasks[1].state='success';
  await store.write(tasks);
  const seen:string[]=[];
  const resumed=new TaskQueue(store,async task=>{seen.push(task.id); return {state:'duplicate',message:'already saved'};});
  await resumed.drain();
  assert.deepEqual(seen,[first.id]);
  assert.equal((await store.read())[0].state,'duplicate');
  assert.equal((await store.read())[1].id,second.id);
});

test('expiration uses finish time, removes every terminal state, and preserves all pending work', async () => {
  const now = 100_000;
  const tasks: SaveTask[] = [
    { ...input, id:'queued', state:'queued', createdAt:0, message:'' },
    { ...input, id:'downloading', state:'downloading', createdAt:0, message:'' },
    { ...input, id:'uploading', state:'uploading', createdAt:0, message:'' },
    { ...input, id:'recent', state:'success', createdAt:0, finishedAt:99_999, message:'' },
    ...(['success','duplicate','warning','error'] as const).map(state => ({
      ...input, id:state, state, createdAt:0, finishedAt:90_000, message:'',
    })),
    { ...input, id:'legacy', state:'success', createdAt:0, message:'' },
  ];
  const store = storage(tasks);
  const queue = new TaskQueue(store, async()=>({state:'success',message:'done'}));
  await queue.prune(10_000, now);
  assert.deepEqual((await store.read()).map(task=>task.id), ['queued','downloading','uploading','recent']);
  await queue.prune(0, now + 1_000_000);
  assert.equal((await store.read()).length, 4);
});

test('completion timestamps are recorded and retry clears the prior expiration time', async()=>{
  const store=storage();
  const queue=new TaskQueue(store,async()=>{throw new Error('offline');});
  const task=await queue.add(input);
  const start=Date.now();
  await queue.drain();
  assert.ok((await store.read())[0].finishedAt! >= start);
  await queue.retry(task.id);
  assert.equal((await store.read())[0].finishedAt, undefined);
});
