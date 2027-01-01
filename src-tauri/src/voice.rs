use std::sync::Mutex;
use futures_util::{SinkExt,StreamExt};
use tokio::sync::mpsc::{self,Sender};
use tokio_tungstenite::{connect_async,tungstenite::{client::IntoClientRequest,Message}};
use tauri::{State,ipc::Channel};

#[derive(Default)]
pub struct Control(Mutex<Option<(String,Sender<String>)>>);

#[tauri::command]
pub fn send_voice(state:State<Control>,id:String,data:String)->Result<(),String>{
    let mut active=state.0.lock().unwrap();
    let (_,sender)=active.as_ref().filter(|(token,_)|token==&id).ok_or("inactive")?;
    if data.is_empty(){*active=None;return Ok(())}
    sender.try_send(data).map_err(|_|"closed".to_string())
}

#[tauri::command]
pub fn open_voice(state:State<Control>,id:String,region:String,model:String,key:String,events:Channel<String>)->Result<(),String>{
    if !matches!(region.as_str(),"cn-beijing"|"ap-southeast-1") ||
        !model.bytes().all(|c|c.is_ascii_alphanumeric()||b"_-.".contains(&c)) ||
        !id.bytes().all(|c|c.is_ascii_hexdigit()) || id.len()!=32 {return Err("invalid profile".into())}
    let url=format!("wss://{region}.maas.qianwenaiapi.com/api-ws/v1/live?model={model}");
    let mut req=url.into_client_request().map_err(|_|"invalid address")?;
    req.headers_mut().insert("Authorization",format!("Bearer {key}").parse().map_err(|_|"invalid key")?);
    req.headers_mut().insert("X-Session-Id",format!("sess_{id}").parse().unwrap());
    let (tx,mut rx)=mpsc::channel::<String>(16);
    *state.0.lock().unwrap()=Some((id,tx));
    tauri::async_runtime::spawn(async move{
        let result=tokio::time::timeout(std::time::Duration::from_secs(15),connect_async(req)).await;
        if let Ok(Ok((mut socket,_)))=result{
            if events.send(r#"{"type":"bridge.ready"}"#.into()).is_err(){return}
            loop{
                tokio::select!{
                    data=rx.recv()=>match data{
                        Some(text)=>if socket.send(Message::Text(text.into())).await.is_err(){break},
                        None=>break,
                    },
                    incoming=socket.next()=>match incoming{
                        Some(Ok(Message::Text(text)))=>if events.send(text.to_string()).is_err(){break},
                        Some(Ok(Message::Close(_)))|None|Some(Err(_))=>break,
                        _=>{}
                    }
                }
            }
            let _=socket.close(None).await;
        }
        let _=events.send(String::new());
    });
    Ok(())
}
