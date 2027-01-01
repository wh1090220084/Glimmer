#![cfg_attr(target_os="windows", windows_subsystem = "windows")]
mod voice;
mod search;
mod vault;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
use std::sync::Mutex;
use tauri::{Manager, State};

struct Database(Mutex<Connection>);

fn initialize(conn: Connection) -> rusqlite::Result<Database> {
    conn.execute_batch("PRAGMA secure_delete = ON;
        CREATE TABLE IF NOT EXISTS embeddings (space TEXT, body TEXT, vector TEXT NOT NULL, PRIMARY KEY(space,body));
        CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS docs(id INTEGER PRIMARY KEY, kind INTEGER, company TEXT, label TEXT, digest TEXT UNIQUE, UNIQUE(kind,label));
        CREATE TABLE IF NOT EXISTS parts(doc INTEGER, pos INTEGER, loc TEXT, body TEXT, PRIMARY KEY(doc,pos));")?;
    search::initialize(&conn)?;
    Ok(Database(Mutex::new(conn)))
}

fn err(e: impl std::fmt::Display) -> String { e.to_string() }

#[tauri::command]
fn load_workspace(db: State<Database>) -> Result<Value,String> {
    let conn=db.0.lock().map_err(err)?;
    let state: Option<String> = conn.query_row("SELECT state FROM workspace WHERE id=1",[],|r|r.get(0)).optional().map_err(err)?;
    let mut docs=conn.prepare("SELECT id,kind,company,label,digest FROM docs ORDER BY id").map_err(err)?;
    let mut parts=conn.prepare("SELECT doc,pos,loc,body FROM parts ORDER BY doc,pos").map_err(err)?;
    let docs=docs.query_map([],|r|Ok(serde_json::json!([r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,String>(2)?,r.get::<_,String>(3)?,r.get::<_,String>(4)?]))).map_err(err)?.collect::<Result<Vec<_>,_>>().map_err(err)?;
    let parts=parts.query_map([],|r|Ok(serde_json::json!([r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,String>(2)?,r.get::<_,String>(3)?]))).map_err(err)?.collect::<Result<Vec<_>,_>>().map_err(err)?;
    Ok(serde_json::json!({"state":state,"docs":docs,"parts":parts}))
}

type Doc=(i64,i64,String,String,String);
type Part=(i64,i64,String,String);

fn write(db:&Database, state:Option<String>, docs:Option<Vec<Doc>>, parts:Option<Vec<Part>>) -> Result<(),String> {
    let mut conn=db.0.lock().map_err(err)?;
    let tx=conn.transaction().map_err(err)?;
    if let Some(value)=state {
        if docs.is_some() {tx.execute("DELETE FROM embeddings",[]).map_err(err)?;}
        if value.is_empty() {
            tx.execute("DELETE FROM workspace",[]).map_err(err)?;
        } else {
            tx.execute("INSERT OR REPLACE INTO workspace VALUES(1,?)",[value]).map_err(err)?;
        }
    }
    if let (Some(docs),Some(parts))=(docs,parts) {
        tx.execute_batch("DELETE FROM parts; DELETE FROM docs; DELETE FROM knowledge_fts;").map_err(err)?;
        let mut add=tx.prepare("INSERT INTO docs VALUES(?,?,?,?,?)").map_err(err)?;
        for (id,kind,company,label,digest) in docs {
            add.execute(params![id,kind,company,label,digest]).map_err(err)?;
        }
        let mut add_part=tx.prepare("INSERT INTO parts VALUES(?,?,?,?)").map_err(err)?;
        for (doc,pos,loc,body) in parts {
            add_part.execute(params![doc,pos,loc,body]).map_err(err)?;
        }
        search::rebuild(&tx).map_err(err)?;
    }
    tx.commit().map_err(err)
}

#[tauri::command]
fn save_workspace(db:State<Database>, state:Option<String>, docs:Option<Vec<Doc>>, parts:Option<Vec<Part>>) -> Result<(),String>{
    write(&db,state,docs,parts)
}

#[tauri::command]
fn vector_cache(db:State<Database>, space:String, updates:Vec<(String,String)>, clear:bool)->Result<Vec<(String,String)>,String>{
    let mut conn=db.0.lock().map_err(err)?;
    let tx=conn.transaction().map_err(err)?;
    if clear {tx.execute("DELETE FROM embeddings",[]).map_err(err)?;}
    let mut out=Vec::new();
    if !updates.is_empty(){
        search::store(&tx,&space,updates).map_err(err)?;
    }else if !clear{
        let mut query=tx.prepare("SELECT body,CAST(length(vector)/4 AS TEXT) FROM embeddings WHERE space=?").map_err(err)?;
        out=query.query_map([space],|row|Ok((row.get(0)?,row.get(1)?))).map_err(err)?.collect::<Result<_,_>>().map_err(err)?;
    }
    tx.commit().map_err(err)?;
    Ok(out)
}

#[tauri::command]
fn selected_vectors(db:State<Database>,space:String,texts:Vec<String>)->Result<Vec<Vec<f32>>,String>{
    if texts.len()>32{return Err("too many comparison vectors".into())}
    let conn=db.0.lock().map_err(err)?;
    texts.iter().map(|body|search::get(&conn,&space,body).map_err(err)?.ok_or_else(||"missing vector".into())).collect()
}

#[tauri::command]
async fn ranked_parts(app:tauri::AppHandle,space:String,term:String,labels:Vec<String>)->Result<Vec<Value>,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let db=app.state::<Database>();
        let conn=db.0.lock().map_err(err)?;
        search::rank(&conn,&space,&term,&labels).map_err(err)
    }).await.map_err(err)?
}

fn main() {
    tauri::Builder::default()
        .setup(|app|{
            let smoke=std::env::args().any(|v|v=="--smoke-test");
            let dir=if smoke {app.path().app_data_dir()?.join("smoke-test")} else {app.path().app_data_dir()?};
            std::fs::create_dir_all(&dir)?;
            app.manage(initialize(Connection::open(dir.join("mentor.sqlite3"))?)?);
            app.manage(voice::Control::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![load_workspace,save_workspace,vector_cache,selected_vectors,ranked_parts,voice::open_voice,voice::send_voice,smoke_mode,verify_disk,vault::credential])
        .run(tauri::generate_context!())
        .expect("failed to start Interview Mentor");
}

#[tauri::command]
fn smoke_mode()->bool {std::env::args().any(|v|v=="--smoke-test")}

#[tauri::command]
fn verify_disk(window:tauri::WebviewWindow,db:State<Database>,reopened:bool)->Result<(),String>{
    if !smoke_mode(){return Err("not a test".into())}
    let count:i64=db.0.lock().unwrap().query_row("SELECT count(*) FROM parts,workspace WHERE body='验证重开仍可查询知识库正文' AND state LIKE '%smoke.txt%'",[],|r|r.get(0)).map_err(err)?;
    window.set_title(if count==0 {"Missing data"} else if reopened {"Mentor verified reopen"} else {"Mentor verified write"}).map_err(err)
}

#[test]
fn reopen_and_rollback(){
    let path=std::env::temp_dir().join(format!("mentor-test-{}.db",std::process::id()));
    let open=||initialize(Connection::open(&path).unwrap()).unwrap();
    let doc=(1,3,String::new(),"资料".into(),"digest".into());
    write(&open(),Some("old".into()),Some(vec![doc.clone()]),Some(vec![(1,0,"段".into(),"测试".into())])).unwrap();
    assert!(write(&open(),Some("new".into()),Some(vec![doc.clone(),doc]),Some(vec![])).is_err());
    let value:String=open().0.lock().unwrap().query_row("SELECT state||label||body FROM workspace,docs,parts",[],|r|r.get(0)).unwrap();
    assert_eq!(value,"old资料测试");
    std::fs::remove_file(path).unwrap();
}
