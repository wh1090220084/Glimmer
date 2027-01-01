#[tauri::command]
pub fn credential(slot:String,action:String,value:Option<String>)->Result<Option<String>,String>{
    if !matches!(slot.as_str(),"models"|"cn"|"sg"|"duplex"|"live"){
        return Err("Unsupported credential slot".into())
    }
    #[cfg(windows)]
    {
        let service=if super::smoke_mode(){"app.morning.interviewmentor.smoke"}else{"app.morning.interviewmentor"};
        access(service,&slot,&action,value).map_err(|_|"Windows 凭据管理器不可用，请使用临时密钥。".into())
    }
    #[cfg(not(windows))]
    {
        let _=(action,value);
        Err("此平台暂不支持凭据存储".into())
    }
}

#[cfg(windows)]
fn access(service:&str,slot:&str,action:&str,value:Option<String>)->keyring::Result<Option<String>>{
    let entry=keyring::Entry::new(service,slot)?;
    match action{
        "save"=>entry.set_password(&value.ok_or_else(||keyring::Error::Invalid("value".into(),"missing".into()))?)?,
        "load"|"exists"=>match entry.get_password(){
            Ok(s)=>return Ok(Some(if action=="exists"{"yes".into()}else{s})),
            Err(keyring::Error::NoEntry)=>(),
            Err(e)=>return Err(e)
        },
        "delete"=>match entry.delete_credential(){
            Ok(())|Err(keyring::Error::NoEntry)=>(),
            Err(e)=>return Err(e)
        },
        _=>return Err(keyring::Error::Invalid("action".into(),"unknown".into()))
    }
    Ok(None)
}

#[cfg(all(test,windows))]
#[test]
fn credential_round_trip(){
    let service=format!("app.morning.interviewmentor.test.{}",std::process::id());
    let op=|slot:&str,action:&str,value|access(&service,slot,action,value).unwrap();
    op("cn","save",Some("temporary-fixture".into()));
    let saved=op("cn","load",None);
    let other=op("sg","load",None);
    op("cn","delete",None);
    assert_eq!(saved.as_deref(),Some("temporary-fixture"));
    assert!(other.is_none());
    assert!(op("cn","load",None).is_none());
}
