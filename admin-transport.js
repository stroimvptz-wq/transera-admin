'use strict';
(()=>{
// Production transport only. No demo identities, fake data or client-side financial authority.
function createAdminClient({baseURL,getToken,getOwner=()=>'',fetchImpl=fetch,storage=globalThis.sessionStorage,cryptoImpl=globalThis.crypto}){
 if(!/^https:\/\/functions\.yandexcloud\.net\/[a-z0-9]+$/.test(baseURL||''))throw Error('Функция админки ещё не подключена.');
 const pending=new Map(),inflight=new Map();const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
 async function request(route,body){if(!/^\/admin\/[a-z/-]+(?:\?.*)?$/.test(route))throw Error('Недопустимый адрес админки.');const token=getToken();if(!token)throw Object.assign(Error('Войдите в аккаунт.'),{status:401});const [path,query]=route.split('?'),response=await fetchImpl(baseURL+'?route='+encodeURIComponent(path)+(query?'&'+query:''),{method:body?'POST':'GET',headers:{'X-TRANSERA-Token':'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000)});let data;try{data=await response.json()}catch{throw Object.assign(Error('Сервер не подтвердил результат. Повторите проверку с прежним идентификатором.'),{uncertain:true})}if(!response.ok||data.ok===false)throw Object.assign(Error(data.error||'Не удалось выполнить действие.'),{status:response.status,code:data.code,uncertain:response.status>=500});return data}
 async function command(action,payload,reason){const actor=getOwner();if(!actor)throw Error('Не удалось проверить аккаунт администратора.');const fingerprint=stable({owner:actor,action,payload,reason}),digest=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint)),key='business-admin-command:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');if(inflight.has(key))return inflight.get(key);let id=pending.get(key);if(!id)try{id=storage?.getItem(key)||null}catch{}if(!id){id=cryptoImpl.randomUUID();pending.set(key,id);try{storage?.setItem(key,id)}catch{}}
 const promise=request('/admin/command',{id,action,payload,reason}).catch(error=>{if(error.status&&error.status<500){pending.delete(key);try{storage?.removeItem(key)}catch{}}throw error}).finally(()=>inflight.delete(key));inflight.set(key,promise);return promise}
 return Object.freeze({get:request,command});
}

window.createBusinessAdminClient=createAdminClient;
})();
