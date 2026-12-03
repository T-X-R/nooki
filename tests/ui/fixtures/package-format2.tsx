import {createRoot} from 'react-dom/client'
import {PackageImportModal} from '../../../src/features/capabilities/PackageImportModal.tsx'
import '../../../src/app/global.css'
let installs=0
Object.assign(window,{qa:{get installs(){return installs}},__TAURI_INTERNALS__:{invoke:async(command:string)=>{
 if(command==='capability_package_inspect')return{formatVersion:2,manifest:{id:'example.quick',name:'无页面命令包',description:'静态入口与独立资源示例',version:'1.0.0',hostApi:'1.0.0',dataVersion:1,minPlatformVersion:'0.19.0',permissions:[],requiredServices:['environment'],optionalServices:[],entries:{commands:{roll:{entry:'roll.js'}}},assets:{'assets/tone.wav':'audio/wav'}},archiveSha256:'a'.repeat(64),files:[{path:'manifest.json'},{path:'roll.js'},{path:'assets/tone.wav'}],expandedBytes:4096,activationAvailable:false,activationReason:'The isolated runtime is not available yet.'}
 if(command==='capability_package_install'){installs++;throw new Error('Must never install this fixture')}
 throw new Error(`Unexpected fixture command: ${command}`)
}}})
createRoot(document.getElementById('root')!).render(<main><p>Synthetic static inspection UI — no package execution</p><PackageImportModal language="zh" onClose={()=>{}} onInstalled={async()=>{}}/></main>)
