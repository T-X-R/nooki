//! Scoped task content and optimistic draft editing, using the existing task-data transaction.
use crate::{capability_authority::{InvocationBinding,InvocationContext},capability_runtime::{PlatformState,CapabilityPermission},task_selection::Item};
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use sha2::{Digest,Sha256};
use std::{collections::BTreeMap,path::Path};
#[derive(Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Receipt { capability_id:String,payload_hash:String,result:Item }
fn digest(value:&impl Serialize)->Result<String,String>{Ok(format!("{:x}",Sha256::digest(serde_json::to_vec(value).map_err(|e|e.to_string())?)))}
fn receipts(board:&Value)->Result<BTreeMap<String,Receipt>,String>{
    let value=board.get("capabilityUpdateReceipts").cloned().unwrap_or(json!({}));
    if serde_json::to_vec(&value).unwrap().len()>1024*1024{return Err("RESOURCE_LIMIT: task update receipts".into());}
    let records:BTreeMap<String,Receipt>=serde_json::from_value(value).map_err(|_|"INVALID_INPUT: task update receipts")?;
    let hex=|v:&str|v.len()==64&&v.bytes().all(|c|c.is_ascii_hexdigit());let mut counts=BTreeMap::new();
    if records.len()>1024{return Err("RESOURCE_LIMIT: task update receipts".into());}
    for(key,r)in &records {let n=counts.entry(&r.capability_id).or_insert(0);*n+=1;
        if *n>256||!hex(key)||!hex(&r.payload_hash)||r.capability_id.is_empty()||r.capability_id.len()>256||r.result.id.is_empty()||r.result.id.len()>256||r.result.revision==0||r.result.revision>crate::task_revisions::MAX_REVISION{return Err("INVALID_INPUT: task update receipt".into());}
    }Ok(records)
}
pub(crate) fn validate(board:&Value)->Result<(),String>{receipts(board).map(|_|())}
fn fields(value:&Value,allowed:&[&str])->Result<(),String>{if value.as_object().is_none_or(|o|o.keys().any(|k|!allowed.contains(&k.as_str()))){return Err("INVALID_INPUT: task fields".into());}Ok(())}
fn own(card:&Value,context:&InvocationContext)->bool{card["provenance"]["type"]=="capability"&&card["provenance"]["capabilityId"]==context.capability_id}
fn editable(card:&Value)->bool{card["status"]=="todo"&&card["engine"]!="goals"&&card["archived"]!=true}
fn snapshot(card:&Value,grant:Option<&str>)->Value{
    let mut value=json!({"id":card["id"],"revision":card["revision"],"title":card["title"],"description":card["description"].as_str().unwrap_or(""),"status":card["status"],"archived":card["archived"]==true,"editable":editable(card)});
    if let Some(grant)=grant{value["grantId"]=json!(grant);}value
}
fn whole_board(root:&Path, context:&InvocationContext)->Result<bool,String> {
    use crate::capability_runtime::module_access::{whole_module,WorkspaceModule};
    whole_module(root,context,WorkspaceModule::Board)
}
fn selected<'a>(root:&Path,board:&'a Value,context:&InvocationContext,item:&Item,grant:Option<&str>,operation:&str)->Result<&'a Value,String>{
    let card=board["cards"].as_array().unwrap().iter().find(|c|c["id"]==item.id).ok_or("RESOURCE_UNAVAILABLE: task missing")?;
    if !own(card,context) {
        if let Some(grant) = grant { crate::task_selection::authorize(root,board,context,grant,item,operation)?; }
        else if !whole_board(root,context)? { return Err("PERMISSION_DENIED: selected task grant required".into()); }
    }
    if card["revision"]!=item.revision{return Err("CONFLICT: task changed; refresh or select it again".into());}Ok(card)
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Target {item:Item,grant_id:Option<String>}
#[derive(Deserialize,Serialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct Update {item:Item,grant_id:Option<String>,patch:BTreeMap<String,Value>}
fn apply(root:&Path,board:&mut Value,context:&InvocationContext,request:&Value)->Result<Value,String>{
    fields(request,&["input","key"])?;
    let key=request["key"].as_str().filter(|k|!k.is_empty()&&k.len()<=128&&!k.chars().any(char::is_control)).ok_or("INVALID_INPUT: task update key")?;
    let input:Update=serde_json::from_value(request["input"].clone()).map_err(|_|"INVALID_INPUT: task update")?;
    if input.patch.is_empty()||input.patch.iter().any(|(k,v)|match k.as_str(){"title"=>v.as_str().is_none_or(|s|s.trim().is_empty()||s.chars().count()>120),"description"=>v.as_str().is_none_or(|s|s.chars().count()>20000),_=>true}){return Err("INVALID_INPUT: only draft title and description can be edited".into());}
    let key=digest(&(&context.capability_id,"board.update",key))?;let hash=digest(&input)?;let mut records=receipts(board)?;
    if let Some(receipt)=records.get(&key){if receipt.payload_hash!=hash{return Err("CONFLICT: update key was reused with different input".into());}crate::task_goals::confirm_save(root)?;return serde_json::to_value(&receipt.result).map_err(|e|e.to_string());}
    if records.len()>=1024||records.values().filter(|r|r.capability_id==context.capability_id).count()>=256{return Err("RESOURCE_LIMIT: task update receipts full".into());}
    let card=selected(root,board,context,&input.item,input.grant_id.as_deref(),"update")?;
    if !editable(card){return Err("PERMISSION_DENIED: only unstarted task drafts can be edited".into());}
    let changed=input.patch.iter().any(|(k,v)|card.get(k)!=Some(v));
    let result=Item{id:input.item.id.clone(),revision:if changed{crate::task_revisions::next(board)?}else{input.item.revision}};
    let card=board["cards"].as_array_mut().unwrap().iter_mut().find(|c|c["id"]==input.item.id).unwrap();for(k,v)in input.patch {card[&k]=v;}
    records.insert(key,Receipt{capability_id:context.capability_id.clone(),payload_hash:hash,result:result.clone()});board["capabilityUpdateReceipts"]=serde_json::to_value(records).map_err(|e|e.to_string())?;
    board["writeToken"]=json!(crate::capability_authority::nonce()?);crate::task_goals::save(root,board)?;serde_json::to_value(result).map_err(|e|e.to_string())
}
pub(crate) fn call(state:&PlatformState,scope:&InvocationBinding,method:&str,input:&Value)->Result<Value,String>{
    if serde_json::to_vec(input).unwrap().len()>65536{return Err("RESOURCE_LIMIT: task request".into());}
    let root=state.data_dir();let _data=crate::task_worker::data_lock(root)?.ok_or("RESOURCE_BUSY: task data is changing")?;
    state.with_isolated_context(&scope.context,|installed|{
        scope.check(root,&scope.context)?;crate::user_data::ensure_restore_complete(root)?;
        let permission=if method=="board.update"{CapabilityPermission::BoardUpdate}else{CapabilityPermission::BoardRead};if !installed.manifest.permissions.contains(&permission){return Err("PERMISSION_DENIED: task permission missing".into());}
        let mut board=crate::task_goals::load(root)?;
        match method {
            "board.update"=>apply(root,&mut board,&scope.context,input),
            "board.get"=>{let target:Target=serde_json::from_value(input.clone()).map_err(|_|"INVALID_INPUT: task reference")?;Ok(snapshot(selected(root,&board,&scope.context,&target.item,target.grant_id.as_deref(),"read")?,target.grant_id.as_deref()))},
            "board.list"=>{
                fields(input,&["limit","after"])?;let limit=input.get("limit").map_or(Some(50),Value::as_u64).filter(|n|(1..=100).contains(n)).ok_or("INVALID_INPUT: task list limit")? as usize;
                let after=input.get("after").map(|v|v.as_str().ok_or("INVALID_INPUT: task cursor")).transpose()?;
                let selections=crate::task_selection::readable(root,&board,&scope.context)?;let mut values=Vec::new();
                let module = whole_board(root,&scope.context)?.then(|| crate::task_selection::module_grant_id(&scope.context));
                for card in board["cards"].as_array().unwrap(){if module.is_some() || own(card,&scope.context){values.push(snapshot(card,module.as_deref()));}else if let Some((item,grant))=selections.get(card["id"].as_str().unwrap()){if card["revision"]==item.revision{values.push(snapshot(card,Some(grant)));}}}
                values.sort_by(|a,b|a["id"].as_str().cmp(&b["id"].as_str()));
                if let Some(after)=after{values.retain(|v|v["id"].as_str().unwrap()>after);}
                let more=values.len()>limit;values.truncate(limit);let cursor=if more{values.last().map(|v|v["id"].clone())}else{None};Ok(json!({"items":values,"nextCursor":cursor}))
            },_=>Err("UNSUPPORTED_SERVICE: task operation".into())
        }
    })
}

#[cfg(test)]
#[path="capability_board_access_tests.rs"]
mod tests;
