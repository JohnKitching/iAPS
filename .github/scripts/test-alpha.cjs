'use strict';
const assert = require('node:assert/strict');
const check = require('./check-alpha-update.cjs');
const first = 'f88f91502ae7a74f7d01fb74be26a054ac6e1f6a';
const alpha = 'c0b5e9c92594c3f3b1919749411c062bb73c8a7e';
const newer = '2'.repeat(40);
const merged = '3'.repeat(40);
const firstUpload = Date.parse('2026-12-23T17:27:22Z');
const now = firstUpload + 60 * 86400000;
const run = (conclusion, age = 0, head_sha = first) => ({
  conclusion, head_sha, status: conclusion ? 'completed' : 'in_progress', updated_at: new Date(now - age*86400000).toISOString()
});
async function test({source = alpha, head = first, runs = [], manual = false, force = false, bad = false, time = now,
  event, job, current, moved = false, retry = false}, expected) {
  const out = {};
  const requests = [];
  let reads = 0;
  const summary = {addHeading(){return this}, addRaw(){return this}, async write(){}};
  const context = {repo:{owner:'JohnKitching',repo:'iAPS'},eventName: manual ? 'workflow_dispatch' : 'schedule', payload:{inputs:{force}}};
  if (event) {
    context.eventName = 'workflow_run';
    context.payload.workflow_run = event;
  }
  const core = {summary, setOutput:(k,v)=>out[k]=v};
  const github = {
    async request(route,args) {
      assert.equal(route,'POST /repos/{owner}/{repo}/actions/runs/{run_id}/rerun-failed-jobs');
      requests.push(args);
    },
    rest:{repos:{
    async getBranch({owner, branch}) {
      assert.equal(branch,owner === 'Artificial-Pancreas' ? 'alpha' : 'alpha-testing');
      return {data:{commit:{sha:branch === 'alpha' ? source : (reads++ && moved ? first : head)}}};
    },
    async getCommit(){return {data:{commit:{message:bad?'other':'Merge\n\nUpstream-alpha: '+newer},parents:[{sha:first},{sha:newer}]}}}
  },actions:{
    async listJobsForWorkflowRun(args) {
      assert.equal(args.run_id, runs[0].id);
      assert.equal(args.filter, 'latest');
      return {data:{jobs:job ? [job] : []}};
    },
    async getWorkflowRun(){return {data:current || runs[0]}},
    async listWorkflowRuns({branch,event}) {
    assert.equal(branch,'alpha-testing');
    assert.equal(event,'workflow_dispatch');
    return {data:{workflow_runs:runs}};
  }}}};
  await check({github, context, core, now:time});
  assert.deepEqual(requests, retry ? [{...context.repo,run_id:runs[0].id}] : []);
  assert.deepEqual([out.build,out.sync,out.sha,out.previous_sha], [...expected.map(String),source,head]);
}
(async()=>{
  await test({},[true,false]);
  await test({time:firstUpload},[false,false]);
  await test({time:now-1},[false,false]);
  await assert.rejects(test({time:firstUpload,head:'5283c97e298ed19048e86c946f229dc361f60310',bad:true}), /Unexpected/);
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
  const failed = {...run('failure',0,merged), id:71, run_attempt:1,
    event:'workflow_dispatch', head_branch:'alpha-testing'};
  const skipped = {name:'Build',status:'completed',run_attempt:1,conclusion:'skipped',steps:[]};
  const scenario = {head:merged,source:newer,runs:[failed],event:failed,job:skipped};
  const checkRetry = (overrides, retry=false) => test({...scenario,...overrides,retry},[false,false]);
  await checkRetry({},true);
  await checkRetry({event:null},true);
  await checkRetry({job:{...skipped,conclusion:'cancelled',runner_id:0}},true);
  const buildJob = conclusion => ({...skipped,conclusion:'failure',runner_id:12,
    steps:[{name:'Fastlane upload to TestFlight',conclusion}]});
  await checkRetry({job:buildJob('skipped')},true);
  await checkRetry({job:buildJob('success')});
  await checkRetry({job:buildJob('failure')});
  await checkRetry({job:{...skipped,conclusion:'failure',runner_id:12}});
  await checkRetry({job:null});
  const second = {...failed,run_attempt:2,conclusion:'timed_out'};
  await checkRetry({event:second,runs:[second],job:{...skipped,run_attempt:2}},true);
  const last = {...failed,run_attempt:3};
  await checkRetry({event:last,runs:[last],job:{...skipped,run_attempt:3}});
  await checkRetry({event:null,runs:[last],job:{...skipped,run_attempt:3}});
  await checkRetry({event:{...failed,id:70}});
  await checkRetry({event:{...failed,event:'push'}});
  await checkRetry({event:{...failed,head_branch:'dev'}});
  await checkRetry({runs:[{...failed,conclusion:'cancelled'}]});
  await checkRetry({runs:[failed,run('success',1,merged)]});
  await checkRetry({runs:[failed,run(null)]});
  await checkRetry({source:alpha});
  await checkRetry({current:{...failed,status:'queued'}});
  await checkRetry({current:second});
  await checkRetry({moved:true});
  await checkRetry({runs:[]});
  await test({...scenario,event:null,runs:[{...last,...run('failure',1,merged)}]},[true,false]);
  console.log('Alpha controller and retry checks passed');
})().catch(e=>{ console.error(e); process.exitCode=1; });
