import {z} from 'zod';
type SecureAdapter={getItemAsync(key:string):Promise<string|null>;setItemAsync(key:string,value:string):Promise<void>;deleteItemAsync(key:string):Promise<void>};
const manifest=z.object({generation:z.string().uuid(),count:z.number().int().min(1).max(1024)});
type Generation=z.infer<typeof manifest>;
export const authPrefix='bubble.v1.';
export function secureAuthStorage(adapter:SecureAdapter,uuid:()=>string){
 const locks=new Map<string,Promise<void>>();
 function ordered<T>(key:string,work:()=>Promise<T>){
   const result=(locks.get(key)??Promise.resolve()).then(work);
   const tail=result.then(()=>{},()=>{});locks.set(key,tail);
   void tail.then(()=>{if(locks.get(key)===tail)locks.delete(key)});
   return result;
 }
 async function current(key:string){const data=await adapter.getItemAsync(authPrefix+key);return data===null?null:manifest.parse(JSON.parse(data))}
 const part=(key:string,g:Generation,i:number)=>authPrefix+key+'.'+g.generation+'.'+i;
 async function clear(key:string,g:Generation|null){if(g)await Promise.all(Array.from({length:g.count},(_,i)=>adapter.deleteItemAsync(part(key,g,i))))}
 return {
 getItem:(key:string)=>ordered(key,async()=>{
   const g=await current(key);if(!g)return null;
   const chunks=await Promise.all(Array.from({length:g.count},(_,i)=>adapter.getItemAsync(part(key,g,i))));
   if(chunks.includes(null))throw new Error('Saved account session is incomplete.');
   return decodeURIComponent(chunks.join(''));
 }),
 setItem:(key:string,value:string)=>ordered(key,async()=>{
   const old=await current(key),encoded=encodeURIComponent(value);
   const g=manifest.parse({generation:uuid(),count:Math.max(1,Math.ceil(encoded.length/1600))});
   try{for(let i=0;i<g.count;i++)await adapter.setItemAsync(part(key,g,i),encoded.slice(1600*i,1600*(i+1)));
     await adapter.setItemAsync(authPrefix+key,JSON.stringify(g));
   }catch(error){await clear(key,g);throw error}
   await clear(key,old);
 }),
 removeItem:(key:string)=>ordered(key,async()=>{const g=await current(key);await adapter.deleteItemAsync(authPrefix+key);await clear(key,g)})
 };
}
