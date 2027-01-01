use rusqlite::{params,Connection,OptionalExtension,Result,Error};
use serde_json::{json,Value};
use std::collections::{HashMap,HashSet};

fn encode(text:&str)->Result<Vec<u8>>{
    let v:Vec<f32>=serde_json::from_str(text).map_err(|e|Error::ToSqlConversionFailure(Box::new(e)))?;
    let norm=v.iter().map(|x|x*x).sum::<f32>().sqrt();
    if !norm.is_finite() || norm==0. || v.len()>65536{return Err(Error::InvalidQuery)}
    Ok(v.iter().flat_map(|x|(x/norm).to_le_bytes()).collect())
}

pub fn store(c:&Connection,space:&str,updates:Vec<(String,String)>)->Result<()>{
    let mut size:Option<usize>=c.query_row("SELECT length(vector) FROM embeddings WHERE space=? LIMIT 1",[space],|r|r.get(0)).optional()?;
    let mut put=c.prepare("INSERT OR REPLACE INTO embeddings VALUES(?,?,?)")?;
    for (body,text) in updates{
        let bytes=encode(&text)?;
        if *size.get_or_insert(bytes.len())!=bytes.len(){return Err(Error::InvalidQuery)}
        put.execute(params![space,body,bytes])?;
    }
    Ok(())
}

pub fn get(c:&Connection,space:&str,body:&str)->Result<Option<Vec<f32>>>{
    c.query_row("SELECT vector FROM embeddings WHERE space=? AND body=?",
        params![space,body],|r|Ok(r.get_ref(0)?.as_blob()?.chunks_exact(4)
        .map(|b|f32::from_le_bytes(b.try_into().unwrap())).collect())).optional()
}

// Keep Latin technical names intact, index overlapping pairs in Han runs.
fn tokens(text:&str)->Vec<String>{
    let mut out=Vec::new();
    let mut word=String::new();
    let mut prev=None;
    for ch in text.chars().chain([' ']){
        if ch.is_ascii_alphanumeric(){word.push(ch.to_ascii_lowercase());prev=None;continue}
        if !word.is_empty(){out.push(std::mem::take(&mut word))}
        if ('\u{3400}'..='\u{9fff}').contains(&ch){
            out.push(ch.to_string());
            if let Some(p)=prev{out.push(format!("{p}{ch}"))}
            prev=Some(ch)
        }else{prev=None}
    }
    out
}
pub fn rebuild(c:&Connection)->Result<()>{
    let mut read=c.prepare("SELECT p.rowid,p.body FROM parts p JOIN docs d ON d.id=p.doc WHERE d.kind=3")?;
    let mut put=c.prepare("INSERT INTO knowledge_fts(rowid,terms) VALUES(?,?)")?;
    let mut rows=read.query([])?;
    while let Some(r)=rows.next()?{
        put.execute(params![r.get::<_,i64>(0)?,tokens(r.get_ref(1)?.as_str()?).join(" ")])?;
    }
    Ok(())
}
pub fn initialize(c:&Connection)->Result<()>{
    if c.pragma_query_value(None,"user_version",|r|r.get::<_,i64>(0))?>=1{return Ok(())}
    let tx=c.unchecked_transaction()?;
    tx.execute_batch("ALTER TABLE embeddings RENAME TO legacy_vectors;
        CREATE TABLE embeddings(space TEXT,body TEXT,vector BLOB NOT NULL,PRIMARY KEY(space,body));
        CREATE VIRTUAL TABLE knowledge_fts USING fts5(terms);")?;
    {
        let mut old=tx.prepare("SELECT space,body,vector FROM legacy_vectors")?;
        let mut put=tx.prepare("INSERT INTO embeddings VALUES(?,?,?)")?;
        let mut rows=old.query([])?;
        while let Some(r)=rows.next()?{
            put.execute(params![r.get_ref(0)?.as_str()?,r.get_ref(1)?.as_str()?,encode(r.get_ref(2)?.as_str()?)?])?;
        }
    }
    rebuild(&tx)?;
    tx.execute_batch("DROP TABLE legacy_vectors; PRAGMA user_version=1;")?;
    tx.commit()
}

fn dot(v:&[f32],blob:&[u8])->f32{
    if blob.len()!=v.len()*4{return 0.}
    let mut sums=[0f32;8];
    for (i,(x,b)) in v.iter().zip(blob.chunks_exact(4)).enumerate(){
        sums[i%8]+=x*f32::from_le_bytes(b.try_into().unwrap());
    }
    sums.iter().sum::<f32>().clamp(-1.,1.)
}

pub fn rank(c:&Connection,space:&str,term:&str,labels:&[String])->Result<Vec<Value>>{
    if labels.is_empty(){return Ok(vec![])}
    let query=get(c,space,term)?;
    let selected:HashSet<_>=labels.iter().map(String::as_str).collect();
    let mut docs=c.prepare("SELECT id,label FROM docs WHERE kind=3")?;
    let docs=docs.query_map([],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?)))?
        .collect::<Result<Vec<_>>>()?.into_iter().filter(|(_,s)|selected.contains(s.as_str())).collect::<Vec<_>>();
    let mut words=tokens(term);
    if term.chars().count()>1{words.retain(|w|w.len()!=3||w.is_ascii())}
    words.truncate(64);
    let mut lexical=HashMap::new();
    let mut peak=0f32;
    if !words.is_empty(){
        let expr=words.iter().map(|s|format!("\"{s}\"")).collect::<Vec<_>>().join(" OR ");
        let mut fts=c.prepare("SELECT f.rowid,-bm25(knowledge_fts),p.doc FROM knowledge_fts f JOIN parts p ON p.rowid=f.rowid WHERE knowledge_fts MATCH ?")?;
        let ids:HashSet<_>=docs.iter().map(|d|d.0).collect();
        let mut rows=fts.query([expr])?;
        while let Some(r)=rows.next()?{
            if !ids.contains(&r.get::<_,i64>(2)?){continue}
            let weight=r.get::<_,f32>(1)?;
            peak=peak.max(weight);
            lexical.insert(r.get::<_,i64>(0)?,weight);
        }
    }
    let mut scan=c.prepare("SELECT p.rowid,p.body,p.loc,e.vector FROM parts p
        LEFT JOIN embeddings e ON e.space=? AND e.body=p.body AND ? WHERE p.doc=? ORDER BY p.pos")?;
    let mut top:Vec<(f32,String,f32,f32,Vec<String>)>=Vec::new();
    let needle=term.to_lowercase();
    for (id,label) in docs{
        let mut rows=scan.query(params![space,query.is_some(),id])?;
        while let Some(r)=rows.next()?{
            let body=r.get_ref(1)?.as_str()?;
            let lex=if body.to_lowercase().contains(&needle){1.}else{
                lexical.get(&r.get::<_,i64>(0)?).copied().unwrap_or(0.)/peak.max(f32::EPSILON)*0.95
            };
            let sem=match (&query,r.get_ref(3)?){
                (Some(q),rusqlite::types::ValueRef::Blob(b))=>dot(q,b),_=>0.
            };
            let score=lex*0.45+sem.max(0.)*0.55;
            if top.len()==32 && score<top[31].0{continue}
            if let Some(hit)=top.iter_mut().find(|v|v.1==body){
                hit.4.push(format!("{label} · {}",r.get_ref(2)?.as_str()?));
                continue
            }
            if top.len()==32 && score<=top[31].0{continue}
            let i=top.partition_point(|x|x.0>=score);
            top.insert(i,(score,body.into(),lex,sem,vec![format!("{label} · {}",r.get_ref(2)?.as_str()?)]));
            top.truncate(32);
        }
    }
    Ok(top.into_iter().map(|(score,body,lex,semantic,sources)|json!({ "body":body,"sources":sources,"lex":lex,"semantic":semantic,"score":score })).collect())
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn invalid_legacy_vector_rolls_back(){
        let c=Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE embeddings(space,body,vector TEXT);
          INSERT INTO embeddings VALUES('old','ok','[3,4]'),('old','bad','[0]');").unwrap();
        assert!(initialize(&c).is_err());
        assert_eq!(c.query_row("SELECT COUNT(*) FROM embeddings WHERE typeof(vector)='text'",[],|r|r.get::<_,i64>(0)).unwrap(),2);
    }
    #[test]
    fn migration_and_scope(){
        let c=Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE embeddings(space,body,vector TEXT);
          INSERT INTO embeddings VALUES('a','图像识别','[3,4]');
          INSERT INTO embeddings VALUES('a','视觉','[3,4]');
          CREATE TABLE docs(id,kind,label); CREATE TABLE parts(doc,pos,loc,body);
          INSERT INTO docs VALUES(1,3,'A'),(2,3,'B'),(3,4,'A');
          INSERT INTO parts VALUES(1,0,'行1','图像识别'),(1,1,'行2','模型部署'),
          (2,0,'行3','视觉'),(3,0,'行4','视觉');").unwrap();
        initialize(&c).unwrap();
        initialize(&c).unwrap();
        assert_eq!(get(&c,"a","视觉").unwrap().unwrap(),vec![0.6,0.8]);
        let labels=vec!["A".to_owned()];
        let hits=rank(&c,"a","视觉",&labels).unwrap();
        assert_eq!(hits.len(),2);
        assert!(hits[0]["semantic"].as_f64().unwrap()>0.99);
        assert_eq!(rank(&c,"b","部署技术",&labels).unwrap()[0]["body"],"模型部署");
        assert!(store(&c,"a",vec![("bad".into(),"[1]".into())]).is_err());
    }
    #[test]
    #[ignore]
    fn bench_search(){
        let dir=std::env::temp_dir().join(format!("mentor-bench-{}.sqlite",std::process::id()));
        let mut c=Connection::open(&dir).unwrap();
        c.execute_batch("CREATE TABLE docs(id INTEGER PRIMARY KEY,kind,label);
          INSERT INTO docs VALUES(1,3,'A');
          CREATE TABLE parts(doc INTEGER,pos INTEGER,loc,body,PRIMARY KEY(doc,pos));
          CREATE TABLE embeddings(space,body,vector TEXT);").unwrap();
        initialize(&c).unwrap();
        let mut data=vec![0u8;4096];
        data[..4].copy_from_slice(&1f32.to_le_bytes());
        c.execute("INSERT INTO embeddings VALUES('a','模型部署',?)",[&data]).unwrap();
        let mut prev=0;
        for n in [10000,50000,100000]{
            let tx=c.transaction().unwrap();
            for i in prev..n{
                let text=format!("测评资料 {i} {}",if i%100==0{"部署成本"}else{"算法优化"});
                data.fill(0);
                let offset=(i%1024)*4;
                data[offset..offset+4].copy_from_slice(&1f32.to_le_bytes());
                tx.prepare_cached("INSERT INTO embeddings VALUES('a',?,?)").unwrap().execute(params![text,data]).unwrap();
                tx.prepare_cached("INSERT INTO parts VALUES(1,?,'行',?)").unwrap().execute(params![i as i64,text]).unwrap();
                tx.prepare_cached("INSERT INTO knowledge_fts(rowid,terms) VALUES(?,?)").unwrap().execute(params![(i+1) as i64,tokens(&text).join(" ")]).unwrap();
            }
            tx.commit().unwrap();
            prev=n;
            let mut ms=vec![];
            for _ in 0..6{
                let start=std::time::Instant::now();
                let hits=rank(&c,"a","模型部署",&["A".into()]).unwrap();
                assert_eq!(hits.len(),32);
                assert_eq!(hits[0]["semantic"],1.0);
                ms.push(start.elapsed().as_millis());
            }
            ms.remove(0);
            ms.sort();
            println!("{n} parts / 1024 dimensions: {ms:?} ms");
        }
        drop(c);
        std::fs::remove_file(dir).unwrap();
    }
}
