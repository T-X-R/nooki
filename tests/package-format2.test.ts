import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {archiveFiles,validateArchiveManifest,compatibility} from '../scripts/package-format2.mjs'
import {kitFiles} from '../scripts/build-capability-kit.mjs'
const manifest={formatVersion:2,id:'example.quick',name:'Quick',version:'1.0.0',hostApi:'1.0.0',dataVersion:1,minPlatformVersion:'0.19.0',permissions:[],requiredServices:['environment'],optionalServices:[],entries:{commands:{roll:{entry:'roll.js',title:'Roll',description:'Return a number',inputSchema:{type:'object'},effect:'read',confirmation:'never',execution:'immediate'}}},assets:{'assets/tone.wav':'audio/wav'}}
test('independent exported packer creates headless ZIP with exact binary bytes and never imports its code',async()=>{
 const root=await mkdtemp(join(tmpdir(),'nooki-format2-kit-'))
 try{
  const files=await kitFiles(),project=join(root,'project')
  for(const [name,content] of Object.entries(files))if(name.startsWith('assets/starter/')){const path=join(project,name.slice(15));await mkdir(dirname(path),{recursive:true});await writeFile(path,content)}
  await symlink(new URL('../node_modules',import.meta.url).pathname,join(project,'node_modules'),'dir')
  await writeFile(join(project,'manifest.json'),JSON.stringify(manifest));await writeFile(join(project,'roll.js'),"throw new Error('Package code must not execute')")
  await mkdir(join(project,'assets'));await writeFile(join(project,'assets/tone.wav'),new Uint8Array([0,255,2,0]))
  execFileSync(process.execPath,['scripts/check.mjs'],{cwd:project,stdio:'pipe'})
  execFileSync(process.execPath,['scripts/package-capability.mjs','.', 'dist'],{cwd:project,stdio:'pipe'})
  const archive=join(project,'dist/example.quick-1.0.0.capability.zip')
  const result=execFileSync('python3',['-c','import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1]); print(json.dumps({"names":sorted(z.namelist()),"bytes":list(z.read("assets/tone.wav"))}))',archive],{encoding:'utf8'})
  assert.deepEqual(JSON.parse(result),{names:['assets/tone.wav','manifest.json','roll.js'],bytes:[0,255,2,0]})
 }finally{await rm(root,{recursive:true,force:true})}
})
test('format-2 packer rejects unsupported requirements, invalid commands and linked resources',async()=>{
 assert.throws(()=>validateArchiveManifest({...manifest,hostApi:'2.0.0'}),/Host API/)
 validateArchiveManifest({...manifest,requiredServices:['board','conversations','agents'],permissions:['board.create','conversations.handoff','agents.run']})
 assert.throws(()=>validateArchiveManifest({...manifest,requiredServices:['future.service']}),/unavailable/)
 assert.throws(()=>validateArchiveManifest({...manifest,entries:{commands:{roll:{...manifest.entries.commands.roll,execution:'job'}}}}),/declared Job/)
 const root=await mkdtemp(join(tmpdir(),'nooki-format2-links-'))
 try{
  await writeFile(join(root,'manifest.json'),JSON.stringify(manifest));await writeFile(join(root,'real.js'),'export default 1')
  await symlink(join(root,'real.js'),join(root,'roll.js'));await assert.rejects(archiveFiles(root,manifest),/Linked/)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('migration entries are statically packaged and require the migration contract',async()=>{
 const next={...manifest,dataVersion:2,minPlatformVersion:'0.30.0',permissions:['storage'],assets:{},migrations:{'1':{entry:'migrate.js'}}}
 validateArchiveManifest(next)
 assert.throws(()=>validateArchiveManifest({...next,minPlatformVersion:'0.29.0'}),/Migrations require/)
 assert.throws(()=>validateArchiveManifest({...next,migrations:{'2':{entry:'migrate.js'}}}),/migration source/)
 const root=await mkdtemp(join(tmpdir(),'nooki-migration-kit-'))
 try{
  await writeFile(join(root,'manifest.json'),JSON.stringify(next));await writeFile(join(root,'roll.js'),'export function run(){return 1}')
  await writeFile(join(root,'migrate.js'),"throw new Error('Static packaging must not execute migration code')")
  assert.deepEqual((await archiveFiles(root,next)).map(file=>file.path).sort(),['manifest.json','migrate.js','roll.js'])
 }finally{await rm(root,{recursive:true,force:true})}
})

test('format-2 compatibility declarations enforce each required service and permission version', () => {
 for(const [permission,minimum] of Object.entries(compatibility.permissions)) {
  const current={...manifest,minPlatformVersion:minimum,permissions:[permission]}
  validateArchiveManifest(current)
  const [major,minor]=minimum.split('.').map(Number)
  assert.throws(()=>validateArchiveManifest({...current,minPlatformVersion:`${major}.${minor-1}.0`}))
 }
 for(const [name,rule] of Object.entries(compatibility.services)) {
  const current={...manifest,minPlatformVersion:rule.minimum,permissions:rule.anyPermission.slice(0,1),requiredServices:[name]}
  validateArchiveManifest(current)
  if(rule.anyPermission.length)assert.throws(()=>validateArchiveManifest({...current,permissions:[]}))
 }
 for(const version of ['1.0.0-beta','01.0.0'])assert.throws(()=>validateArchiveManifest({...manifest,version}))
})

test('package icons are optional, declared static assets checked before packaging', async () => {
 const root=await mkdtemp(join(tmpdir(),'nooki-icon-package-'))
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#91bcb0"/></svg>'
 const withIcon={...manifest,minPlatformVersion:'0.45.0',icon:'assets/icon.svg',assets:{'assets/icon.svg':'image/svg+xml'}}
 try {
  await mkdir(join(root,'assets'));await writeFile(join(root,'manifest.json'),JSON.stringify(withIcon));await writeFile(join(root,'roll.js'),'export function run(){return 1}')
  await writeFile(join(root,'assets/icon.svg'),svg)
  assert.ok((await archiveFiles(root,withIcon)).some(file=>file.path==='assets/icon.svg'))
  assert.throws(()=>validateArchiveManifest({...withIcon,minPlatformVersion:'0.44.4'}),/icon/i)
  assert.throws(()=>validateArchiveManifest({...withIcon,assets:{}}),/icon/i)
  assert.throws(()=>validateArchiveManifest({...withIcon,icon:'https://example.com/icon.svg'}))
  await writeFile(join(root,'assets/icon.svg'),svg.replace('<circle','<script/><circle'))
  await assert.rejects(archiveFiles(root,withIcon),/SVG/)
 } finally { await rm(root,{recursive:true,force:true}) }
})
