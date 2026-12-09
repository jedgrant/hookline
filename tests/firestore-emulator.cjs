// Run via npm run test:firestore. All requests are fixed to the local demo emulators.
const assert = require('node:assert/strict');
const project = 'demo-hookline';
const auth = 'http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/';
const root = 'projects/'+project+'/databases/(default)/documents';
const db = 'http://127.0.0.1:18080/v1/'+root;
const path = 'workspaces/default/';
async function request(url,method,body,token){
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  return fetch(url,{method,headers,body:body && JSON.stringify(body)});
}
async function ok(response){
  const body=await response.json();
  assert.ok(response.ok,JSON.stringify(body));return body;
}
async function verifiedUser(email){
  const credentials={email,password:'Emulator-test-only-123',returnSecureToken:true};
  const call=async(name,body)=>ok(await request(auth+'accounts:'+name+'?key=demo-key','POST',body));
  const user=await call('signUp',credentials);
  await call('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:user.idToken});
  const codes=await ok(await request('http://127.0.0.1:19099/emulator/v1/projects/'+project+'/oobCodes','GET'));
  const code=codes.oobCodes.find(c=>c.email===email && c.requestType==='VERIFY_EMAIL');
  assert.ok(code,'Verification message available');
  await call('update',{oobCode:code.oobCode});
  return call('signInWithPassword',credentials);
}
async function run(){
  const suffix=Date.now(), email='writer'+suffix+'@example.test';
  const user=await verifiedUser(email), outsider=await verifiedUser('other'+suffix+'@example.test');
  const commit=(writes,token)=>request(db+':commit','POST',{writes},token);
  const name=id=>root+'/'+path+id;
  const record='records/videos_test-'+suffix, member='members/'+user.localId, invite='invites/'+email;
  const str=stringValue=>({stringValue});
  const memberWrite={update:{name:name(member),fields:{email:str(email)}},updateTransforms:[{fieldPath:'joinedAt',setToServerValue:'REQUEST_TIME'}]};
  const claim=[memberWrite,{delete:name(invite)}];
  assert.equal((await commit(claim,user.idToken)).status,403);
  await ok(await request(db+'/'+path+invite,'PATCH',{fields:{email:str(email)}},'owner'));
  assert.equal((await request(db+'/'+path+invite,'GET',null,outsider.idToken)).status,403);
  await ok(await commit(claim,user.idToken));
  const audit={mapValue:{fields:{createdBy:str(user.localId),updatedBy:str(user.localId),editor:str(email)}}};
  const write={update:{name:name(record),fields:{title:str('Draft'),_audit:audit}},updateTransforms:['createdAt','updatedAt'].map(k=>({fieldPath:'_audit.'+k,setToServerValue:'REQUEST_TIME'}))};
  await ok(await commit([write],user.idToken));
  await ok(await request(db+'/'+path+record,'GET',null,user.idToken));
  assert.equal((await request(db+'/'+path+record,'GET',null,outsider.idToken)).status,403);
  assert.equal((await commit([write],outsider.idToken)).status,403);
  const badId={...write,update:{...write.update,name:name('records/unknown-'+suffix)}};
  assert.equal((await commit([badId],user.idToken)).status,403,'unknown record kinds are refused');
  assert.equal((await request(db+'/'+path+'usage/2026-12','GET',null,user.idToken)).status,403,'usage counters are server-only');
  await ok(await request(db+'/'+path+member,'DELETE',null,'owner'));
  assert.equal((await commit(claim,user.idToken)).status,403);
  assert.equal((await request(db+'/'+path+record,'GET',null,user.idToken)).status,403);
  console.log('Verified invitation claims, member writes, record id limits, server-only usage, outsider denial, and membership revocation.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
