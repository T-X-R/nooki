// Format-2 inputs are built JavaScript/CSS plus declared passive assets. Never import package code.
import Ajv from 'ajv/dist/2020.js'
import {readFile,lstat,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {resolve,join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
const schema=JSON.parse(await readFile(new URL('../packages/capability-contract/src/archive-v2.schema.json',import.meta.url),'utf8'))
const ajv=new Ajv({strict:false,allErrors:false,validateFormats:false}),validate=ajv.compile(schema)
export const hostApi='1.0.0'
const numeric=value=>typeof value==='string'&&/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/.test(value)?value.split('.').map(Number):null
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]
export function validateArchiveManifest(manifest){
 if(Buffer.byteLength(JSON.stringify(manifest))>65536||!validate(manifest))throw new Error(`Invalid format-2 manifest: ${ajv.errorsText(validate.errors)}`)
 if(manifest.id.startsWith('workbench.')||!manifest.name.trim())throw new Error('Invalid package identity')
 const api=numeric(manifest.hostApi),minimum=numeric(manifest.minPlatformVersion)
 if(!api||api[0]!==1||compare(api,numeric(hostApi))>0)throw new Error(`Unsupported Host API; this kit supports ${hostApi}`)
 if(!numeric(manifest.version)||!minimum||compare(minimum,[0,19,0])<0)throw new Error('Format 2 requires numeric versions and Nooki 0.19.0 or later')
 if(manifest.permissions.includes('schedules.run')&&compare(minimum,[0,40,0])<0)throw new Error('Schedules require Nooki 0.40.0')
 if(manifest.permissions.some(p=>['conversations.create','conversations.continue'].includes(p))&&compare(minimum,[0,39,0])<0)throw new Error('Conversation creation/continuation requires Nooki 0.39.0')
 if(manifest.permissions.some(p=>['board.read','board.update'].includes(p))&&compare(minimum,[0,36,0])<0)throw new Error('Scoped task reading/editing requires Nooki 0.36.0')
 if(manifest.permissions.includes('media.play-local')&&compare(minimum,[0,31,0])<0)throw new Error('media.play-local requires Nooki 0.31.0')
 if(manifest.requiredServices.includes('media')&&!manifest.permissions.includes('media.play-local'))throw new Error('media requires media.play-local')
 if(Object.values(manifest.entries.services??{}).some(entry=>entry.controlSchema)&&compare(minimum,[0,31,0])<0)throw new Error('Service controls require Nooki 0.31.0')
 if(Object.values(manifest.entries.jobs??{}).some(entry=>entry.controlSchema))throw new Error('Only continuing services accept controlSchema')
 if(manifest.migrations){
  if(compare(minimum,[0,30,0])<0||!manifest.permissions.includes('storage'))throw new Error('Migrations require Nooki 0.30.0 and storage permission')
  for(const from of Object.keys(manifest.migrations))if(Number(from)>2147483647||Number(from)===manifest.dataVersion)throw new Error('Invalid migration source version')
 }
 if(manifest.permissions.includes('artifacts.read-selected')&&compare(minimum,[0,28,0])<0)throw new Error('artifacts.read-selected requires Nooki 0.28.0 or later')
 if(manifest.permissions.includes('artifacts.publish')&&compare(minimum,[0,26,0])<0)throw new Error('artifacts.publish requires Nooki 0.26.0 or later')
 if(manifest.requiredServices.includes('artifacts')&&!manifest.permissions.some(p=>['artifacts.publish','artifacts.read-selected'].includes(p)))throw new Error('artifacts requires a publish or selected-read permission')
 if(manifest.permissions.includes('services.run')&&compare(minimum,[0,24,0])<0)throw new Error('services.run requires Nooki 0.24.0 or later')
 if((manifest.requiredServices.includes('activity')||manifest.permissions.some(p=>['activity.read','activity.write'].includes(p)))&&compare(minimum,[0,34,0])<0)throw new Error('Isolated activity requires Nooki 0.34.0')
 if(manifest.requiredServices.includes('activity')&&!manifest.permissions.some(p=>['activity.read','activity.write','documents.publish'].includes(p)))throw new Error('Activity requires a scoped permission')
 if(manifest.requiredServices.includes('jobs')&&compare(minimum,[0,37,0])<0)throw new Error('Page Jobs require Nooki 0.37.0')
 for(const name of manifest.requiredServices){
  if(!['schedules','jobs','activity','media','environment','storage','library','documents','board','conversations','agents','services','artifacts','page','navigation'].includes(name))throw new Error(`Required isolated service unavailable: ${name}`)
  if(manifest.optionalServices.includes(name))throw new Error('A service cannot be both required and optional')
 }
 if(manifest.requiredServices.includes('schedules')&&!manifest.permissions.includes('schedules.run'))throw new Error('schedules requires schedules.run permission')
 if(manifest.requiredServices.includes('storage')&&!manifest.permissions.includes('storage'))throw new Error('Storage requires its permission')
 if(manifest.requiredServices.includes('services')&&!manifest.permissions.includes('services.run'))throw new Error('services requires services.run permission')
 if((Object.values(manifest.entries.pages??{}).some(page=>page.resourceKinds)||manifest.requiredServices.some(service=>['page','navigation'].includes(service)))&&compare(minimum,[0,29,0])<0)throw new Error('Page resource navigation requires Nooki 0.29.0 or later')
 for(const entry of Object.values(manifest.entries).flatMap(group=>Object.values(group))){
  for(const name of ['inputSchema','outputSchema','parametersSchema','controlSchema'])if(entry[name]){
   if(Buffer.byteLength(JSON.stringify(entry[name]))>16384)throw new Error('Entry schema exceeds 16 KiB')
   // Synchronous compilation cannot load remote refs. A fresh instance avoids cross-entry $id reuse.
   new Ajv({strict:false,validateFormats:false}).compile(entry[name])
  }
 }
 for(const command of Object.values(manifest.entries.commands??{})){
  if(command.execution==='job'?!manifest.entries.jobs?.[command.job]:command.job!==undefined)throw new Error('Command must reference a declared Job or be immediate')
 }
 return manifest
}
const media={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',woff2:'font/woff2',json:'application/json',txt:'text/plain',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}
export async function archiveFiles(directory,manifest){
 validateArchiveManifest(manifest)
 const declared=new Map([['manifest.json','application/json']])
 for(const entry of Object.values(manifest.entries).flatMap(group=>Object.values(group))){declared.set(entry.entry,'text/javascript');if(entry.styles)declared.set(entry.styles,'text/css')}
 for(const migration of Object.values(manifest.migrations??{}))declared.set(migration.entry,'text/javascript')
 for(const [path,type] of Object.entries(manifest.assets)){
  if(!path.startsWith('assets/')||media[path.split('.').at(-1)]!==type||declared.has(path))throw new Error('Invalid passive asset declaration')
  declared.set(path,type)
 }
 if(declared.size>256||new Set([...declared.keys()].map(path=>path.toLowerCase())).size!==declared.size)throw new Error('Too many files or case-conflicting paths')
 let total=0;const files=[]
 for(const [path,type] of declared){
  let current=resolve(directory)
  for(const segment of path.split('/')){current=join(current,segment);const stat=await lstat(current);if(stat.isSymbolicLink())throw new Error(`Linked package resource: ${path}`)}
  const stat=await lstat(current);if(!stat.isFile()||stat.size>16*1024*1024)throw new Error(`Invalid or oversized file: ${path}`)
  total+=stat.size;if(total>64*1024*1024)throw new Error('Expanded package exceeds 64 MiB')
  if(type.startsWith('text/')||type==='application/json'){
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await readFile(current))
   if(['text/javascript','text/css'].includes(type)&&!text.trim())throw new Error(`Empty entry: ${path}`)
  }
  files.push({path,source:current})
 }
 return files
}
export async function packFormat2(directory,output,manifest){
 const files=await archiveFiles(directory,manifest),temporary=await mkdtemp(join(tmpdir(),'nooki-format2-'))
 try{
  const list=join(temporary,'files.json');await writeFile(list,JSON.stringify(files));await mkdir(output,{recursive:true})
  const archive=join(output,`${manifest.id}-${manifest.version}.capability.zip`)
  execFileSync('python3',['-c','import json,sys,zipfile,os\nwith zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED) as z:\n for f in json.load(open(sys.argv[1])): z.write(f["source"],f["path"])\nif os.path.getsize(sys.argv[2])>32*1024*1024:\n os.remove(sys.argv[2]); raise ValueError("Archive exceeds 32 MiB")',list,archive])
  console.log(`Package: ${archive}\nFormat 2: statically packaged; execution requires a supported Nooki runtime.`)
  return archive
 }finally{await rm(temporary,{recursive:true,force:true})}
}
