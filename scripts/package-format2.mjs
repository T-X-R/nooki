// Format-2 inputs are built JavaScript/CSS plus declared passive assets. Never import package code.
import Ajv from 'ajv/dist/2020.js'
import {iconNames,iconDataUrl} from '../packages/capability-contract/src/icons.mjs'
import {readFile,lstat,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {resolve,join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
const schema=JSON.parse(await readFile(new URL('../packages/capability-contract/src/archive-v2.schema.json',import.meta.url),'utf8'))
const ajv=new Ajv({strict:false,allErrors:false,validateFormats:false}),validate=ajv.compile(schema)
export const compatibility=JSON.parse(await readFile(new URL('../packages/capability-contract/src/compatibility.json',import.meta.url),'utf8'))
export const hostApi=compatibility.hostApi
const numeric=value=>typeof value==='string'&&/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/.test(value)?value.split('.').map(Number):null
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]
export function validateArchiveManifest(manifest){
 if(Buffer.byteLength(JSON.stringify(manifest))>65536||!validate(manifest))throw new Error(`Invalid format-2 manifest: ${ajv.errorsText(validate.errors)}`)
 if(manifest.id.startsWith('workbench.')||!manifest.name.trim())throw new Error('Invalid package identity')
 const api=numeric(manifest.hostApi),minimum=numeric(manifest.minPlatformVersion)
 if(manifest.icon!==undefined){
  if(!minimum||compare(minimum,[0,45,0])<0)throw new Error('Package icons require Nooki 0.45.0')
  if(!iconNames.includes(manifest.icon)&&!['image/svg+xml','image/png'].includes(manifest.assets[manifest.icon]))throw new Error('Package icon must name a declared SVG or PNG asset')
 }
 if(!api||api[0]!==numeric(hostApi)[0]||compare(api,numeric(hostApi))>0)throw new Error(`Unsupported Host API; this kit supports ${hostApi}`)
 if(!numeric(manifest.version)||!minimum||compare(minimum,numeric(compatibility.minimum))<0)throw new Error('Format 2 requires numeric versions and Nooki 0.19.0 or later')
 if(Object.values(manifest.entries.services??{}).some(entry=>entry.controlSchema)&&compare(minimum,[0,31,0])<0)throw new Error('Service controls require Nooki 0.31.0')
 if(Object.values(manifest.entries.jobs??{}).some(entry=>entry.controlSchema))throw new Error('Only continuing services accept controlSchema')
 if(manifest.legacyMigration&&(compare(minimum,[0,43,0])<0||!manifest.permissions.includes('storage')))throw new Error('Legacy migration requires Nooki 0.43.0 and storage permission')
 if(manifest.migrations){
  if(compare(minimum,[0,30,0])<0||!manifest.permissions.includes('storage'))throw new Error('Migrations require Nooki 0.30.0 and storage permission')
  for(const from of Object.keys(manifest.migrations))if(Number(from)>2147483647||Number(from)===manifest.dataVersion)throw new Error('Invalid migration source version')
 }
 for(const permission of manifest.permissions){
  const version=compatibility.permissions[permission]
  if(!version||compare(minimum,numeric(version))<0)throw new Error(`${permission} requires Nooki ${version ?? 'with support for this permission'}`)
 }
 for(const name of manifest.requiredServices){
  const rule=compatibility.services[name]
  if(!rule)throw new Error(`Required isolated service unavailable: ${name}`)
  if(compare(minimum,numeric(rule.minimum))<0)throw new Error(`${name} requires Nooki ${rule.minimum}`)
  if(rule.anyPermission.length&&!rule.anyPermission.some(p=>manifest.permissions.includes(p)))throw new Error(`${name} requires a permission: ${rule.anyPermission.join(', ')}`)
  if(manifest.optionalServices.includes(name))throw new Error('A service cannot be both required and optional')
 }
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
const media={svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',woff2:'font/woff2',json:'application/json',txt:'text/plain',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}
export async function archiveFiles(directory,manifest){
 validateArchiveManifest(manifest)
 const declared=new Map([['manifest.json','application/json']])
 for(const entry of Object.values(manifest.entries).flatMap(group=>Object.values(group))){declared.set(entry.entry,'text/javascript');if(entry.styles)declared.set(entry.styles,'text/css')}
 if(manifest.legacyMigration)declared.set(manifest.legacyMigration.entry,'text/javascript')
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
  if(path===manifest.icon||type==='image/svg+xml')iconDataUrl(type,await readFile(current))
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
