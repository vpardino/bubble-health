import test from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {open,uuid,finished,makePlan} from './helpers.mjs';
import {sync} from '../src/services/sync.ts';
test('a live pull during a history edit preserves the incoming revision and the recoverable draft',()=>{
 const h=open(),repo=h.repo(uuid()),s=finished();repo.importRows([{kind:'session',id:s.id,version:1,body:s}]);
 repo.editHistory(s.id,d=>{d.notes='Phone edit'});assert.equal(repo.historyDiverged(s.id),false);
 repo.importRows([{kind:'session',id:s.id,version:2,body:{...s,notes:'Other device'}}]);assert.equal(repo.historyDiverged(s.id),true);
 assert.throws(()=>repo.saveHistory(s.id),/changed/);assert.equal(repo.queue().length,0);
 const copy=repo.saveHistory(s.id,true);assert.notEqual(copy,s.id);
 const history=repo.list('session');assert.equal(history.find(x=>x.id===s.id).notes,'Other device');assert.equal(history.find(x=>x.id===copy).notes,'Phone edit');
 assert.equal(repo.draft('history:'+s.id,z.unknown()),null);assert.equal(repo.queue().length,1);h.sqlite.close();
});
test('incremental pulls resume a committed page after failure, and the cursor cannot skip malformed data',async()=>{
 const h=open(),repo=h.repo(uuid()),p=makePlan(),q=makePlan();let fail=true;const seen=[];
 const wire={async push(){throw Error('unexpected push')},async pull(after){seen.push(after);
 if(after===null)return {rows:[{kind:'plan',id:p.id,version:1,body:p}],next:'12',checkpoint:'12'};
 if(fail){fail=false;throw Error('lost connection')}
 if(after==='12')return {rows:[{kind:'plan',id:q.id,version:1,body:q}],next:null,checkpoint:'18'};
 return {rows:[],next:null}}};
 await assert.rejects(sync(repo,wire),/lost connection/);await sync(repo,wire);await sync(repo,wire);
 assert.deepEqual(seen,[null,'12','12','18']);assert.equal(repo.list('plan').length,2);
 assert.throws(()=>repo.importRows([{kind:'plan',id:q.id,version:2,body:{...q,items:[]}}],'99'));
 assert.equal(repo.draft('pull-cursor',z.string()),'18');h.sqlite.close();
});
test('routine CRUD, rescheduling, duplicate and deletion preserve the finished snapshot',()=>{
 const h=open(),repo=h.repo(uuid(),true),p=makePlan(),s=finished(p);repo.save('plan',p.id,p);repo.save('session',s.id,s);
 const duplicate={...p,id:uuid(),name:'New split',days:[1,3]};repo.save('plan',duplicate.id,duplicate);repo.save('plan',p.id,{...p,days:[5],items:[{...p.items[0],reps:12}]});repo.save('plan',p.id,null);
 assert.equal(repo.list('plan')[0].id,duplicate.id);assert.deepEqual(repo.list('plan')[0].days,[1,3]);assert.equal(repo.list('session')[0].blocks[0].sets[0].reps,8);h.sqlite.close();
});
