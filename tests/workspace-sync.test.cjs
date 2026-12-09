const test = require('node:test');
const assert = require('node:assert/strict');
const sync = require('../public/workspace-sync.js');
const model = require('../public/model.js');
global.WorkspaceSeed = require('../public/workspace.js');

test('separate edits to the same beat and different platform packages survive', () => {
  const base = model.seed().videos[0];
  const edit = structuredClone(base), remote = structuredClone(base);
  edit.beats[1].say = 'New voiceover';
  remote.beats[1].screen = 'Remote title';
  remote.beats.reverse();
  edit.delivery = {Reels:{slot:'2027-01-04T12:00'}};
  remote.delivery = {TikTok:{title:'Remote caption'}};
  const merged = sync.merge(base, edit, remote);
  assert.equal(merged.beats[2].say,'New voiceover');
  assert.equal(merged.beats[2].screen,'Remote title');
  assert.deepEqual(merged.delivery,{...edit.delivery,...remote.delivery});
});

test('reorders keep concurrent insertions and respect removals', () => {
  const base=model.seed().videos[0], edit=structuredClone(base), remote=structuredClone(base);
  edit.beats.reverse();remote.beats.splice(1,1);remote.beats.push({uid:'new',say:'Added'});
  const merged=sync.merge(base,edit,remote);
  assert.deepEqual(merged.beats.map(b=>b.uid),[base.beats[3].uid,base.beats[2].uid,base.beats[0].uid,'new']);
});

test('legacy records hydrate with stable beat identity; empty cloud has no local demo videos', () => {
  const v=model.seed().videos[0],id='videos_'+v.id;
  for(const beat of v.beats) delete beat.uid;
  const local=sync.hydrate({[id]:v}), edit=structuredClone(local.videos[0]);
  edit.beats[0].screen='Revised';
  const remote=structuredClone(v);remote.beats[1].say='Concurrent';
  const merged=sync.merge(local.videos[0],edit,remote);
  assert.equal(merged.beats[1].say,'Concurrent');
  assert.equal(merged.beats[0].screen,'Revised');
  assert.equal(sync.hydrate({[id]:{_removed:true}}).videos.length,0);
  assert.equal(sync.hydrate({}).videos.length,0);
});

test('pending updates overlay snapshots without resurrecting removed records', () => {
  const base={videos_a:{id:'a',title:'old',notes:''}};
  const edit={videos_a:{...base.videos_a,title:'mine'}};
  const changes=sync.diff(base,edit);
  assert.deepEqual(sync.overlay({videos_a:{...base.videos_a,notes:'theirs'}},changes).videos_a,{...edit.videos_a,notes:'theirs'});
  assert.deepEqual(sync.overlay({},changes),{});
  const initial=sync.records(sync.hydrate({})), changed=structuredClone(initial);
  changed.focus.goal='Follows';
  assert.equal(sync.overlay({},sync.diff(initial,changed)).focus.goal,'Follows');
});

test('shared entry point isolates local data, retains failed edits, retries and restores the preview', async () => {
  const fs=require('node:fs'), vm=require('node:vm');
  const nodes=new Map(), storage=new Map();
  const document={querySelector(key){if(!nodes.has(key))nodes.set(key,{});return nodes.get(key)},addEventListener(){}};
  const location={hash:'#Account',protocol:'https:',search:''};
  let writes=0;
  const session={initial:{},user:{uid:'editor-1',email:'writer@example.test'},listen:()=>()=>{},logout:async()=>{},
    write:async changes=>{
      if(++writes===1)throw Error('Offline');
      return Object.fromEntries(changes.map(c=>[c.id,c.after]));
    }};
  const ctx=vm.createContext({document,location,window:{addEventListener(){}},localStorage:{
    getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},connectCloud:async()=>session,
    crypto,structuredClone,setTimeout:()=>1,clearTimeout(){}});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['workspace','library','model','assist','workspace-sync','app'])run(fs.readFileSync('public/'+file+'.js','utf8'));
  const localPreview=storage.get('hookline.studio.v1');
  await run("joinWorkspace('google')");
  assert.equal(run('s.videos.length'),0);
  run("s.bank.push(M.idea('Team-only idea'));persist()");
  await run('flushCloud()');
  assert.equal(run('failed'),true);
  assert.equal(run('s.bank[0].title'),'Team-only idea');
  assert.equal(JSON.parse(storage.get('hookline.queue.editor-1')).length,1);
  await run('flushCloud()');
  assert.equal(run('pending.length'),0);
  assert.equal(run('s.bank[0].title'),'Team-only idea');
  await run('leaveShared()');
  assert.equal(run('cloud'),null);
  assert.equal(run('s.videos.length'),3);
  assert.equal(storage.get('hookline.studio.v1'),localPreview);
});
