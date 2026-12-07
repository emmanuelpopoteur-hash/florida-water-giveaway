import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE reward(id TEXT PRIMARY KEY, cents INTEGER NOT NULL CHECK(cents>0));
 CREATE TABLE claim(id TEXT PRIMARY KEY, reward_id TEXT NOT NULL UNIQUE REFERENCES reward(id), approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN(0,1)));
 CREATE TABLE allocation(id TEXT PRIMARY KEY, claim_id TEXT NOT NULL REFERENCES claim(id), cents INTEGER NOT NULL CHECK(cents>0), method TEXT NOT NULL CHECK(method IN('paypal','charity','zelle','gift')));
 CREATE TABLE reservation(allocation_id TEXT PRIMARY KEY REFERENCES allocation(id), external_id TEXT NOT NULL UNIQUE, state TEXT NOT NULL CHECK(state IN('reserved','unknown','fulfilled')));
 CREATE TRIGGER allocation_cap BEFORE INSERT ON allocation BEGIN
 SELECT CASE WHEN (SELECT approved FROM claim WHERE id=NEW.claim_id)=1 OR NEW.cents+COALESCE((SELECT SUM(cents) FROM allocation WHERE claim_id=NEW.claim_id),0)>(SELECT r.cents FROM reward r JOIN claim c ON c.reward_id=r.id WHERE c.id=NEW.claim_id) THEN RAISE(ABORT,'allocation rejected') END; END;
 CREATE TRIGGER allocation_immutable BEFORE UPDATE ON allocation BEGIN SELECT RAISE(ABORT,'immutable allocation'); END;
 CREATE TRIGGER allocation_no_delete BEFORE DELETE ON allocation BEGIN SELECT RAISE(ABORT,'immutable allocation'); END;
 CREATE TRIGGER approval_check BEFORE UPDATE OF approved ON claim WHEN NEW.approved=1 BEGIN SELECT CASE WHEN COALESCE((SELECT SUM(cents) FROM allocation WHERE claim_id=NEW.id),0)<>(SELECT cents FROM reward WHERE id=NEW.reward_id) THEN RAISE(ABORT,'incomplete allocation') END; END;
 CREATE TRIGGER reserve_check BEFORE INSERT ON reservation BEGIN SELECT CASE WHEN (SELECT c.approved FROM claim c JOIN allocation a ON a.claim_id=c.id WHERE a.id=NEW.allocation_id)<>1 THEN RAISE(ABORT,'approval required') END; END;
 INSERT INTO reward VALUES('r',35000); INSERT INTO claim(id,reward_id) VALUES('c','r');`);
 return {db,add:(id,cents,method)=>db.prepare('INSERT INTO allocation VALUES(?,?,?,?)').run(id,'c',cents,method),approve:()=>db.exec("UPDATE claim SET approved=1 WHERE id='c'"),reserve:(id,key)=>db.prepare("INSERT INTO reservation VALUES(?,?,'reserved')").run(id,key)};
}
test('duplicate claim blocked',t=>{const {db}=fixture(t);assert.throws(()=>db.exec("INSERT INTO claim(id,reward_id) VALUES('other','r')"))});
test('partial donation totals entitlement',t=>{const f=fixture(t);f.add('a',30000,'paypal');f.add('b',5000,'charity');f.approve();assert.equal(f.db.prepare('SELECT SUM(cents) AS total FROM allocation').get().total,35000)});
test('over allocation blocked',t=>{const f=fixture(t);f.add('a',35000,'paypal');assert.throws(()=>f.add('b',5000,'charity'),/allocation rejected/)});
test('approved allocation cannot change',t=>{const f=fixture(t);f.add('a',35000,'paypal');f.approve();assert.throws(()=>f.db.exec("UPDATE allocation SET cents=30000 WHERE id='a'"),/immutable/)});
test('duplicate reservation blocked',t=>{const f=fixture(t);f.add('a',35000,'paypal');f.approve();f.reserve('a','x');assert.throws(()=>f.reserve('a','y'))});
test('manual payout consumes same entitlement',t=>{const f=fixture(t);f.add('a',35000,'zelle');f.approve();f.reserve('a','manual');assert.throws(()=>f.add('b',35000,'paypal'))});
test('unknown reservation blocks replacement',t=>{const f=fixture(t);f.add('a',35000,'paypal');f.approve();f.reserve('a','x');f.db.exec("UPDATE reservation SET state='unknown'");assert.throws(()=>f.reserve('a','y'))});
test('unapproved allocation cannot reserve',t=>{const f=fixture(t);f.add('a',35000,'paypal');assert.throws(()=>f.reserve('a','x'),/approval required/)});
test('incomplete allocation cannot approve',t=>{const f=fixture(t);f.add('a',30000,'paypal');assert.throws(()=>f.approve(),/incomplete allocation/)});
