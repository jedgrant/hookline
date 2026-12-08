// Uses the local gcloud Application Default Credentials; never prints tokens.
const {execFileSync} = require('node:child_process');
const M = require('../public/model.js');
const Sync = require('../public/workspace-sync.js');
const project = 'hookline-composer';
const root = `projects/${project}/databases/(default)/documents`;
const workspace = 'workspaces/default';
function value(v) {
  if (v === null) return {nullValue:null};
  if (typeof v === 'string') return {stringValue:v};
  if (typeof v === 'boolean') return {booleanValue:v};
  if (typeof v === 'number') return Number.isInteger(v) ? {integerValue:String(v)} : {doubleValue:v};
  if (Array.isArray(v)) return {arrayValue:{values:v.map(value)}};
  return {mapValue:{fields:fields(v)}};
}
const fields = object => Object.fromEntries(Object.entries(object).map(([k,v]) => [k,value(v)]));
async function main() {
  const [command,email] = process.argv.slice(2);
  if (!['inspect','seed','invite'].includes(command) || (command === 'invite' && !/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(email || ''))) {
    throw Error('Usage: node scripts/workspace-admin.cjs inspect|seed|invite [email]');
  }
  const token = execFileSync('gcloud',['auth','application-default','print-access-token'],{encoding:'utf8'}).trim();
  async function request(path, method='GET', body) {
    const r = await fetch(`https://firestore.googleapis.com/v1/${root}${path}`, {
      method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:body && JSON.stringify(body)
    });
    const data = await r.json();
    if (!r.ok && !(method === 'GET' && r.status === 404)) throw Error(`${method} ${path}: ${r.status} ${JSON.stringify(data.error)}`);
    return r.status === 404 ? null : data;
  }
  async function list(group) {
    const docs=[]; let pageToken;
    do {
      const page=await request(`/${workspace}/${group}?pageSize=1000${pageToken?'&pageToken='+encodeURIComponent(pageToken):''}`);
      docs.push(...(page.documents || [])); pageToken=page.nextPageToken;
    } while(pageToken);
    return docs;
  }
  const create = (path,data) => ({update:{name:`${root}/${path}`,fields:fields(data)},currentDocument:{exists:false}});
  if (command === 'inspect') {
    const parent = await request('/'+workspace);
    console.log(JSON.stringify({project,workspace,parent,records:(await list('records')).length,members:await list('members'),invites:await list('invites')},null,2));
  } else if (command === 'seed') {
    const parent = await request('/'+workspace);
    if (parent?.fields?.seedVersion) { console.log('Workspace already seeded; no changes.'); return; }
    if ((await list('records')).length) throw Error('Workspace contains records; refusing to seed over existing work.');
    const records = Sync.records(M.seed());
    const marker = {name:'WritingHabit',seedVersion:1,seededAt:new Date().toISOString()};
    const parentWrite = parent ? {update:{name:`${root}/${workspace}`,fields:fields(marker)},updateMask:{fieldPaths:Object.keys(marker)},currentDocument:{updateTime:parent.updateTime}} : create(workspace,marker);
    await request(':commit','POST',{writes:[parentWrite,...Object.entries(records).map(([id,data])=>create(`${workspace}/records/${id}`,data))]});
    console.log(`Seeded ${Object.keys(records).length} records in ${project}/${workspace}.`);
  } else {
    const normalized=email.toLowerCase();
    if ((await list('members')).some(doc=>doc.fields?.email?.stringValue?.toLowerCase() === normalized)) {
      console.log('Membership already exists; no changes.'); return;
    }
    const path=`${workspace}/invites/${normalized}`;
    if (await request('/'+path)) { console.log('Invitation already exists; no changes.'); return; }
    await request(':commit','POST',{writes:[create(path,{email:normalized})]});
    console.log(`Created workspace invitation for ${normalized}. Sign in with that address to redeem it.`);
  }
}
if (require.main === module) main().catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={value,fields};
