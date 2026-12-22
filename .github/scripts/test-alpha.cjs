'use strict';
const assert = require('node:assert/strict');
const check = require('./check-alpha-update.cjs');
const first = '5283c97e298ed19048e86c946f229dc361f60310';
const alpha = 'df068bb0482d4fc7668d7ae8f5d4ae933ae2b18a';
const newer = '2'.repeat(40);
const merged = '3'.repeat(40);
const firstUpload = Date.parse('2026-12-22T10:57:11Z');
const now = firstUpload + 60 * 86400000;
const run = (conclusion, age = 0, head_sha = first) => ({
  conclusion, head_sha, status: conclusion ? 'completed' : 'in_progress', updated_at: new Date(now - age*86400000).toISOString()
});
async function test({source = alpha, head = first, runs = [], manual = false, force = false, bad = false, time = now}, expected) {
  const out = {};
  const summary = {addHeading(){return this}, addRaw(){return this}, async write(){}};
  const context = {repo:{owner:'JohnKitching',repo:'iAPS'},eventName: manual ? 'workflow_dispatch' : 'schedule', payload:{inputs:{force}}};
  const core = {summary, setOutput:(k,v)=>out[k]=v};
  const github = {rest:{repos:{
    async getBranch({owner, branch}) {
      assert.equal(branch,owner === 'Artificial-Pancreas' ? 'alpha' : 'alpha-testing');
      return {data:{commit:{sha:branch === 'alpha' ? source : head}}};
    },
    async getCommit(){return {data:{commit:{message:bad?'other':'Merge\n\nUpstream-alpha: '+newer},parents:[{sha:first},{sha:newer}]}}}
  },actions:{async listWorkflowRuns({branch,event}) {
    assert.equal(branch,'alpha-testing');
    assert.equal(event,'workflow_dispatch');
    return {data:{workflow_runs:runs}};
  }}}};
  await check({github, context, core, now:time});
  assert.deepEqual([out.build,out.sync,out.sha,out.previous_sha], [...expected.map(String),source,head]);
}
(async()=>{
  await test({},[true,false]);
  await test({time:firstUpload},[false,false]);
  await test({time:firstUpload,source:newer},[true,true]);
  await test({time:firstUpload,manual:true,force:true},[true,false]);
  await test({runs:[run(null)],manual:true,force:true},[false,false]);
  await test({runs:[run('success',59)]},[false,false]);
  await test({runs:[run('success',60)]},[true,false]);
  await test({runs:[run('failure',0.5)]},[false,false]);
  await test({runs:[run('failure',1)]},[true,false]);
  await test({runs:[run('cancelled')],manual:true},[true,false]);
  await test({runs:[run('success')],manual:true,force:true},[true,false]);
  await test({runs:[run('success')],source:newer},[true,true]);
  await test({runs:[run(null)],source:newer},[false,false]);
  await test({head:merged,source:newer,runs:[run('success',0,merged)]},[false,false]);
  await test({head:merged,source:newer,runs:[run('failure',0,merged)]},[false,false]);
  await assert.rejects(test({head:merged,bad:true}), /Unexpected/);
  await assert.rejects(test({source:'bad'}), /Invalid/);
  console.log('17 alpha build controller checks passed');
})().catch(e=>{ console.error(e); process.exitCode=1; });
