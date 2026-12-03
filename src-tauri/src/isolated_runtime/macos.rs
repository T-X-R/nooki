//! The selected WKWebView boundary: configure before creation and replace all package IPC receiving.
use super::*;
use std::{cell::{Cell,RefCell},collections::{HashMap,VecDeque},io::Read,ptr::NonNull,rc::Rc,sync::{Arc,OnceLock}};
use objc2::{class,define_class,msg_send,sel,AllocAnyThread,DeclaredClass,MainThreadMarker,MainThreadOnly,Message,rc::Retained,runtime::{AnyObject,Bool,ProtocolObject,Sel}};
use objc2_foundation::{NSData,NSHTTPURLResponse,NSInputStream,NSMutableDictionary,NSObject,NSObjectProtocol,NSStreamStatus,NSString,NSURLRequest,NSUTF8StringEncoding};
use objc2_web_kit::{WKPreferences,WKInactiveSchedulingPolicy,WKAudiovisualMediaTypes,WKWebsiteDataStore,WKURLSchemeHandler,WKURLSchemeTask,WKWebView,WKWebViewConfiguration};
type Reply=tauri::http::Response<Vec<u8>>;

pub fn availability()->Result<(),String> {
    static SUPPORTED:OnceLock<bool>=OnceLock::new();
    if *SUPPORTED.get_or_init(|| {
        let output=|program:&str,args:&[&str]|std::process::Command::new(program).args(args).output().ok().filter(|r|r.status.success()).map(|r|String::from_utf8_lossy(&r.stdout).trim().to_owned());
        cfg!(target_arch="aarch64") && env!("NOOKI_ISOLATION_ENGINE_PIN")=="1" && output("/usr/bin/sw_vers",&["-buildVersion"]).as_deref()==Some("24G90")
            && output("/usr/libexec/PlistBuddy",&["-c","Print :CFBundleVersion","/System/Library/Frameworks/WebKit.framework/Versions/A/Resources/Info.plist"]).as_deref()==Some("20621.3.11.11.3")
    }) {Ok(())}else{Err("UNSUPPORTED_SERVICE: this macOS/WebKit combination has not been qualified for isolated packages".into())}
}
unsafe fn supports(object:&AnyObject,selector:Sel)->bool {let answer:Bool=msg_send![object,respondsToSelector:selector];answer.as_bool()}
fn configuration(continuing:bool,background:bool)->Result<Retained<WKWebViewConfiguration>,String> {
    let main=MainThreadMarker::new().ok_or("RESOURCE_UNAVAILABLE: WebKit requires the main thread")?;
    unsafe {
        let config=WKWebViewConfiguration::new(main);config.setWebsiteDataStore(&WKWebsiteDataStore::nonPersistentDataStore(main));
        if continuing{config.setMediaTypesRequiringUserActionForPlayback(WKAudiovisualMediaTypes::None);if config.mediaTypesRequiringUserActionForPlayback()!=WKAudiovisualMediaTypes::None{return Err("UNSUPPORTED_SERVICE: approved playback unavailable".into());}}
        let preferences:Retained<WKPreferences>=config.preferences();
        // Host-owned services and finite handlers must still accept control while media is paused.
        if background {
            if !supports(&preferences,sel!(setInactiveSchedulingPolicy:)) || !supports(&preferences,sel!(inactiveSchedulingPolicy)) {return Err("UNSUPPORTED_SERVICE: background runtime scheduling unavailable".into());}
            preferences.setInactiveSchedulingPolicy(WKInactiveSchedulingPolicy::None);
            if preferences.inactiveSchedulingPolicy()!=WKInactiveSchedulingPolicy::None {return Err("UNSUPPORTED_SERVICE: background runtime scheduling could not be verified".into());}
        }
        if ![sel!(_setAllowedNetworkHosts:),sel!(_allowedNetworkHosts),sel!(_setLoadsSubresources:),sel!(_loadsSubresources)].into_iter().all(|s|supports(&config,s))
            || ![sel!(_setPeerConnectionEnabled:),sel!(_peerConnectionEnabled),sel!(_setDNSPrefetchingEnabled:),sel!(_dnsPrefetchingEnabled)].into_iter().all(|s|supports(&preferences,s)) {return Err("UNSUPPORTED_SERVICE: required engine controls unavailable".into());}
        let hosts:Retained<AnyObject>=msg_send![class!(NSSet),new];
        let _:()=msg_send![&config,_setAllowedNetworkHosts:&*hosts];let _:()=msg_send![&config,_setLoadsSubresources:Bool::NO];
        let _:()=msg_send![&preferences,_setPeerConnectionEnabled:Bool::NO];let _:()=msg_send![&preferences,_setDNSPrefetchingEnabled:Bool::NO];
        let hosts:Option<Retained<AnyObject>>=msg_send![&config,_allowedNetworkHosts];
        let count=hosts.map(|h|{let n:usize=msg_send![&*h,count];n});
        let subresources:Bool=msg_send![&config,_loadsSubresources];let peer:Bool=msg_send![&preferences,_peerConnectionEnabled];let dns:Bool=msg_send![&preferences,_dnsPrefetchingEnabled];
        if config.websiteDataStore().isPersistent() || count!=Some(0) || subresources.as_bool() || peer.as_bool() || dns.as_bool() {return Err("UNSUPPORTED_SERVICE: engine controls could not be verified".into());}
        Ok(config)
    }
}
#[derive(Clone)]
struct Pending {task:Retained<ProtocolObject<dyn WKURLSchemeTask>>,stopped:Rc<Cell<bool>>}
pub struct Ivars {app:tauri::AppHandle,owner:String,serial:Cell<u64>,pending:RefCell<HashMap<u64,Pending>>,rate:RefCell<VecDeque<Instant>>}
thread_local! {static HANDLERS:RefCell<HashMap<String,Retained<CapabilityReceiver>>>=RefCell::new(HashMap::new());}
define_class!(
    #[unsafe(super(NSObject))] #[thread_kind=MainThreadOnly] #[ivars=Ivars]
    pub struct CapabilityReceiver;
    unsafe impl NSObjectProtocol for CapabilityReceiver {}
    unsafe impl WKURLSchemeHandler for CapabilityReceiver {
        #[unsafe(method(webView:startURLSchemeTask:))]
        fn start(&self,_view:&WKWebView,task:&ProtocolObject<dyn WKURLSchemeTask>) {
            let id=self.ivars().serial.get();self.ivars().serial.set(id+1);
            self.ivars().pending.borrow_mut().insert(id,Pending{task:task.retain(),stopped:Rc::new(Cell::new(false))});
            if let Err(error)=self.receive(id,task) {self.finish(id,error_reply(&error));}
        }
        #[unsafe(method(webView:stopURLSchemeTask:))]
        fn stop(&self,_view:&WKWebView,task:&ProtocolObject<dyn WKURLSchemeTask>) {
            let address=task as *const _ as usize;
            self.ivars().pending.borrow_mut().retain(|_,pending|{if (&*pending.task) as *const _ as usize==address {pending.stopped.set(true);false}else{true}});
        }
    }
);
fn bounded(value:&NSString,max:usize)->Result<String,String> {if value.length()>max || value.lengthOfBytesUsingEncoding(NSUTF8StringEncoding)>max {Err("RESOURCE_LIMIT: request metadata".into())}else{Ok(value.to_string())}}
struct BodyStream(Retained<NSInputStream>);
impl Read for BodyStream {
    fn read(&mut self,buffer:&mut[u8])->std::io::Result<usize> {
        if buffer.is_empty()||self.0.streamStatus()==NSStreamStatus::AtEnd {return Ok(0);}
        if !self.0.hasBytesAvailable(){return Err(std::io::Error::other("body stream unavailable"));}
        let count=unsafe{self.0.read_maxLength(NonNull::new(buffer.as_mut_ptr()).unwrap(),buffer.len())};
        if count<0 {Err(std::io::Error::other("body stream failed"))}else{Ok(count as usize)}
    }
}
impl Drop for BodyStream {fn drop(&mut self){self.0.close();}}
fn body(request:&NSURLRequest)->Result<Vec<u8>,String> {
    if let Some(data)=request.HTTPBody(){if data.len()>WIRE_BYTES{return Err("RESOURCE_LIMIT: request body".into());}return Ok(data.to_vec());}
    let mut bytes=Vec::new();
    if let Some(stream)=request.HTTPBodyStream(){stream.open();BodyStream(stream).take(WIRE_BYTES as u64+1).read_to_end(&mut bytes).map_err(|_|"INVALID_INPUT: request stream")?;}
    if bytes.len()>WIRE_BYTES {Err("RESOURCE_LIMIT: request body".into())}else{Ok(bytes)}
}
fn response(status:u16,mime:&str,bytes:Vec<u8>)->Reply {
    tauri::http::Response::builder().status(status).header("Content-Type",mime).header("Cache-Control","no-store").header("X-Content-Type-Options","nosniff").body(bytes).unwrap()
}
fn error_reply(error:&str)->Reply {
    let code=error.split(':').next().filter(|c|["INVALID_INPUT","PERMISSION_DENIED","RESOURCE_BUSY","RESOURCE_LIMIT","UNSUPPORTED_SERVICE","CONFLICT","OUTCOME_UNKNOWN","CANCELLED"].contains(c)).unwrap_or("RESOURCE_UNAVAILABLE");
    response(if code=="RESOURCE_BUSY"{429}else{400},"application/json",serde_json::to_vec(&json!({"error":{"code":code,"message":code}})).unwrap())
}
impl CapabilityReceiver {
    fn receive(&self,id:u64,task:&ProtocolObject<dyn WKURLSchemeTask>)->Result<(),String> {
        {let mut rate=self.ivars().rate.borrow_mut();let now=Instant::now();while rate.front().is_some_and(|at|now.duration_since(*at)>=Duration::from_secs(1)){rate.pop_front();}
        if rate.len()>=24 || self.ivars().pending.borrow().len()>4{return Err("RESOURCE_BUSY: runtime receive capacity".into());}rate.push_back(now);}
        static CAPACITY:OnceLock<Arc<tokio::sync::Semaphore>>=OnceLock::new();
        let permit=CAPACITY.get_or_init(||Arc::new(tokio::sync::Semaphore::new(4))).clone().try_acquire_owned().map_err(|_|"RESOURCE_BUSY: runtime receive capacity")?;
        let request=unsafe{task.request()};let native=request.URL().ok_or("INVALID_INPUT: URL")?;
        let url=tauri::Url::parse(&bounded(&*native.absoluteString().ok_or("INVALID_INPUT: URL")?,2048)?).map_err(|_|"INVALID_INPUT: URL")?;
        let method=bounded(&*request.HTTPMethod().ok_or("INVALID_INPUT: method")?,16)?;
        if let Some(headers)=request.allHTTPHeaderFields(){if headers.count()>32{return Err("RESOURCE_LIMIT: headers".into());}let mut total=0;
            for key in headers.allKeys().iter(){let value=headers.objectForKey(&key).ok_or("INVALID_INPUT: header")?;total+=bounded(&key,128)?.len()+bounded(&value,4096)?.len();if total>8192{return Err("RESOURCE_LIMIT: headers".into());}}
        }
        // Never dispatch to Tauri: this also rejects core/plugin/internal commands before decode.
        if url.scheme()!="nooki" || url.host_str()!=Some("localhost") || url.query().is_some() {return Err("PERMISSION_DENIED: native route".into());}
        if method=="OPTIONS"{self.finish(id,response(200,"text/plain",Vec::new()));return Ok(());}
        if url.path()=="/rpc" {
            if method!="POST" {return Err("INVALID_INPUT: RPC method".into());}
            let bytes=body(&request)?;let app=self.ivars().app.clone();let owner=self.ivars().owner.clone();
            tauri::async_runtime::spawn_blocking(move|| {
                let result=(|| {
                    if bytes.len()>WIRE_BYTES{return Err("RESOURCE_LIMIT: request exceeds 64 KiB".into());}
                    let request:services::Request=serde_json::from_slice(&bytes).map_err(|_|"INVALID_INPUT: runtime request")?;
                    if migration::is_migration(&app,&owner)? { app.state::<Runtimes>().dispatch(&app.state::<PlatformState>(),&owner,&bytes) }
                    else if request.method.starts_with("media."){tauri::async_runtime::block_on(media::dispatch(&app,&owner,request))}
                    else if request.method.starts_with("continuing."){tauri::async_runtime::block_on(continuing::dispatch(&app,&owner,request))}
                    else if services::handles(&request.method){tauri::async_runtime::block_on(services::dispatch(&app.state::<PlatformState>(),&app.state::<Runtimes>(),&app.state::<crate::capability_agent_host::AgentHost>(),Some(&app.state::<crate::conversation_host::ConversationHost>()),&owner,request))}
                    else{app.state::<Runtimes>().dispatch(&app.state::<PlatformState>(),&owner,&bytes)}
                })();
                let reply=match result {Ok(value)=>match serde_json::to_vec(&json!({"value":value})){Ok(bytes) if bytes.len()<=WIRE_BYTES=>response(200,"application/json",bytes),_=>error_reply("RESOURCE_LIMIT: response")},Err(error)=>error_reply(&error)};
                let _=app.run_on_main_thread(move||{let _permit=permit;HANDLERS.with(|handlers|{if let Some(handler)=handlers.borrow().get(&owner).cloned(){handler.finish(id,reply);}});});
            });
            return Ok(());
        }
        if method!="GET" && method!="HEAD" {return Err("INVALID_INPUT: resource method".into());}
        if request.HTTPBody().is_some_and(|data|!data.is_empty())||request.HTTPBodyStream().is_some(){return Err("INVALID_INPUT: resource body".into());}
        if let Some(handle)=url.path().strip_prefix("/__nooki/media/") {
            let range=request.valueForHTTPHeaderField(&NSString::from_str("Range")).map(|value|bounded(&value,128)).transpose()?;
            self.finish(id,media::resource(&self.ivars().app,&self.ivars().owner,handle,range.as_deref(),method=="HEAD")?);return Ok(());
        }
        let runtimes=self.ivars().app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;
        let runtime=all.get(&self.ivars().owner).ok_or("PERMISSION_DENIED: removed runtime")?;
        let (mime,bytes)=runtime.files.get(url.path().trim_start_matches('/')).ok_or("PERMISSION_DENIED: undeclared resource")?;
        let mut reply=response(200,mime,if method=="HEAD"{Vec::new()}else{bytes.clone()});
        reply.headers_mut().insert("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self'; connect-src nooki:; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'".parse().unwrap());
        drop(all);self.finish(id,reply);Ok(())
    }
    fn finish(&self,id:u64,reply:Reply) {
        let pending=self.ivars().pending.borrow_mut().remove(&id);
        if let Some(pending)=pending {unsafe {
            let task=&pending.task;let Some(url)=task.request().URL() else{return};let headers=NSMutableDictionary::new();
            headers.insert(&*NSString::from_str("Content-Length"),&*NSString::from_str(&reply.body().len().to_string()));
            for (name,value) in reply.headers(){headers.insert(&*NSString::from_str(name.as_str()),&*NSString::from_str(value.to_str().unwrap()));}
            for (name,value) in [("Access-Control-Allow-Origin","*"),("Access-Control-Allow-Headers","content-type")]{headers.insert(&*NSString::from_str(name),&*NSString::from_str(value));}
            let native=NSHTTPURLResponse::initWithURL_statusCode_HTTPVersion_headerFields(NSHTTPURLResponse::alloc(),&url,reply.status().as_u16() as isize,Some(&NSString::from_str("HTTP/1.1")),Some(&headers)).unwrap();
            if !pending.stopped.get(){task.didReceiveResponse(&native);}if !pending.stopped.get(){task.didReceiveData(&NSData::with_bytes(reply.body()));}if !pending.stopped.get(){task.didFinish();}
        }}
    }
}
pub fn open(app:&tauri::AppHandle,label:&str,bounds:Bounds,styles:Option<String>)->Result<(),String> {
    availability()?;let (continuing,background)={let runtimes=app.state::<Runtimes>();let all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;let runtime=all.get(label).ok_or("PERMISSION_DENIED: runtime removed")?;(runtime.continuing.is_some(),runtime.continuing.is_some()||runtime.execution.is_some()||runtime.migration.is_some())};let config=configuration(continuing,background)?;
    let allocated=MainThreadMarker::new().unwrap().alloc::<CapabilityReceiver>().set_ivars(Ivars{app:app.clone(),owner:label.into(),serial:Cell::new(0),pending:RefCell::new(HashMap::new()),rate:RefCell::new(VecDeque::new())});
    let handler:Retained<CapabilityReceiver>=unsafe{msg_send![super(allocated),init]};
    for scheme in ["ipc","nooki","tauri","asset"] {unsafe{config.setURLSchemeHandler_forURLScheme(Some(ProtocolObject::from_ref(&*handler)),&NSString::from_str(scheme));}}
    HANDLERS.with(|handlers|handlers.borrow_mut().insert(label.into(),handler));
    {
        let runtimes=app.state::<Runtimes>();let mut all=runtimes.0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?;let runtime=all.get_mut(label).ok_or("PERMISSION_DENIED: removed runtime")?;
        let style=styles.map(|path|format!("<link rel=\"stylesheet\" href=\"/{path}\"> ")).unwrap_or_default();
        let html=format!("<!doctype html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">{style}</head><body><div id=\"root\"></div><script type=\"module\" src=\"/__nooki/bootstrap.js\"></script></body></html>");
        runtime.files.insert("__nooki/index.html".into(),("text/html".into(),html.into_bytes()));
        let bootstrap=if runtime.migration.is_some(){include_str!("migration.js")}else if runtime.continuing.is_some(){include_str!("continuing.js")}else if runtime.execution.is_some(){include_str!("execution.js")}else{include_str!("bootstrap.js")}.replace("__ENTRY_JSON__",&serde_json::to_string(&format!("/{}",runtime.entry)).unwrap());
        runtime.files.insert("__nooki/bootstrap.js".into(),("text/javascript".into(),bootstrap.into_bytes()));
        runtime.files.insert("__nooki/sdk.js".into(),("text/javascript".into(),include_bytes!("../../../packages/capability-contract/src/isolated-host.mjs").to_vec()));
    }
    let builder=tauri::webview::WebviewBuilder::new(label,tauri::WebviewUrl::External("about:blank".parse().unwrap())).incognito(true).with_webview_configuration(config)
        .on_navigation(|url|matches!(url.as_str(),"about:blank"|"nooki://localhost/__nooki/index.html"))
        .on_new_window(|_,_|tauri::webview::NewWindowResponse::Deny);
    let window=app.get_window("main").ok_or("RESOURCE_UNAVAILABLE: main window")?;
    let view=window.add_child(builder,tauri::LogicalPosition::new(bounds.x,bounds.y),tauri::LogicalSize::new(bounds.width,bounds.height)).map_err(|e|e.to_string())?;
    view.with_webview(|native|{let view=unsafe{&*(native.inner() as *const WKWebView)};unsafe{view.configuration().userContentController().removeScriptMessageHandlerForName(&NSString::from_str("ipc"));}}).map_err(|e|e.to_string())?;
    if app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.get(label).is_some_and(|r|r.execution.is_some()||r.continuing.is_some()||r.migration.is_some()){view.hide().map_err(|e|e.to_string())?;}
    let context=app.state::<Runtimes>().0.lock().map_err(|_|"RESOURCE_UNAVAILABLE: runtimes")?.get(label).ok_or("PERMISSION_DENIED: removed runtime")?.context.clone();
    if migration::is_migration(app,label)? { view.navigate("nooki://localhost/__nooki/index.html".parse().unwrap()).map_err(|e|e.to_string())?; }
    else { app.state::<PlatformState>().with_isolated_context(&context,|_|view.navigate("nooki://localhost/__nooki/index.html".parse().unwrap()).map_err(|e|e.to_string()))?; }
    Ok(())
}
pub fn close(app:&tauri::AppHandle,label:&str)->Result<(),String> {
    HANDLERS.with(|handlers|{if let Some(handler)=handlers.borrow_mut().remove(label){for pending in handler.ivars().pending.borrow().values(){pending.stopped.set(true);}handler.ivars().pending.borrow_mut().clear();}});
    if let Some(view)=app.get_webview(label){view.close().map_err(|e|e.to_string())?;}
    Ok(())
}
