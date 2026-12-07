import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'vip-ledger-'));const path=join(dir,'ledger.db');
 const a=new DatabaseSync(path),b=new DatabaseSync(path);
 t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
 a.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE claim(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,approved_revision INTEGER);
 CREATE TABLE reservation(claim_id TEXT PRIMARY KEY REFERENCES claim(id),external_id TEXT UNIQUE NOT NULL,state TEXT NOT NULL);
 INSERT INTO claim VALUES('c',1,1);`);
 const reserve=(db,key)=>db.prepare("INSERT INTO reservation SELECT id,?,'reserved' FROM claim WHERE id='c' AND revision=approved_revision ON CONFLICT(claim_id) DO NOTHING").run(key).changes;
 return {a,b,reserve,path};
}
test('independent writers cannot reserve the same claim',t=>{
 const {a,b,reserve}=fixture(t);
 a.exec('BEGIN IMMEDIATE');assert.equal(reserve(a,'stable'),1);
 try{assert.throws(()=>reserve(b,'duplicate'),/locked|busy/i)}finally{a.exec('COMMIT')}
 assert.equal(reserve(b,'duplicate'),0);
});
test('changed revision invalidates approval',t=>{
 const {a,b,reserve}=fixture(t);a.exec("UPDATE claim SET revision=2 WHERE id='c'");
 assert.equal(reserve(b,'stable'),0);
 a.exec("UPDATE claim SET approved_revision=2 WHERE id='c'");
 assert.equal(reserve(b,'stable'),1);
});
test('rolled back reservation permits safe retry',t=>{
 const {a,b,reserve}=fixture(t);a.exec('BEGIN IMMEDIATE');reserve(a,'stable');a.exec('ROLLBACK');
 assert.equal(reserve(b,'stable'),1);
});
test('uncertain committed reservation survives reopening',t=>{
 const {a,path,reserve}=fixture(t);reserve(a,'stable');a.exec("UPDATE reservation SET state='unknown'");
 const reopened=new DatabaseSync(path);try{
 assert.equal(reserve(reopened,'replacement'),0);
 const row=reopened.prepare('SELECT external_id,state FROM reservation').get();
 assert.equal(row.external_id,'stable');assert.equal(row.state,'unknown');
 }finally{reopened.close()}
});
