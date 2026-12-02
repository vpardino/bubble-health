import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {secureAuthStorage} from '../src/services/auth-storage.ts';
test('secure session adapter splits Unicode values, restores on a new instance, serializes updates and erases on logout',async()=>{
 const map=new Map();const adapter={async getItemAsync(k){return map.get(k)??null},async setItemAsync(k,v){assert.ok(v.length<=1600);map.set(k,v)},async deleteItemAsync(k){map.delete(k)}};
 const store=secureAuthStorage(adapter,randomUUID),value='🏋️'.repeat(700);await store.setItem('session',value);
 assert.equal(await secureAuthStorage(adapter,randomUUID).getItem('session'),value);assert.ok(map.size>2);
 await Promise.all([store.setItem('session','first'),store.setItem('session','last')]);assert.equal(await store.getItem('session'),'last');assert.equal(map.size,2);
 await store.removeItem('session');assert.equal(await store.getItem('session'),null);assert.equal(map.size,0);
});
test('failed token rotation preserves the prior manifest and removes incomplete parts',async()=>{
 const map=new Map();let fail=false;const store=secureAuthStorage({async getItemAsync(k){return map.get(k)??null},async setItemAsync(k,v){if(fail&&k.endsWith('.1'))throw Error('device write failed');map.set(k,v)},async deleteItemAsync(k){map.delete(k)}},randomUUID);
 await store.setItem('session','previous');fail=true;await assert.rejects(store.setItem('session','x'.repeat(5000)));assert.equal(await store.getItem('session'),'previous');assert.equal(map.size,2);
});
