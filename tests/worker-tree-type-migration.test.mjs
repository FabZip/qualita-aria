import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');
const dir=new URL('../cloudflare/temperature-proxy/migrations/',import.meta.url);
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')&&f<'0014').sort())db.exec(fs.readFileSync(new URL(file,dir),'utf8'));
const before=db.prepare('SELECT * FROM tree_events ORDER BY id').all();
const indexes=db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='tree_events' ORDER BY name").all();
// Deleted high IDs must never be reused after rebuilding the table.
db.exec("UPDATE sqlite_sequence SET seq=999999 WHERE name='tree_events'");
const related=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('tree_events','sqlite_sequence') ORDER BY name").all().map(({name})=>[name,db.prepare(`SELECT * FROM ${name}`).all()]);
db.exec(fs.readFileSync(new URL('0014_tree_pruning_type.sql',dir),'utf8'));
const after=db.prepare('SELECT * FROM tree_events ORDER BY id').all();
assert.equal(after.length,before.length);
for(let i=0;i<before.length;i++){
 const expected={...before[i]};
 if(expected.source_kind==='calendar'&&['automatic_pending','automatic_confirmed'].includes(expected.validation)&&['unknown','decrement'].includes(expected.event_type)&&/potatur/i.test(expected.title)&&/abbatt/i.test(expected.title)){expected.event_type='pruning_or_decrement';expected.quantity=null}
 assert.deepEqual({...after[i]},expected);
}
assert.deepEqual(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='tree_events' ORDER BY name").all(),indexes);
for(const [name,rows] of related)assert.deepEqual(db.prepare(`SELECT * FROM ${name}`).all(),rows);
assert.equal(db.prepare("SELECT seq FROM sqlite_sequence WHERE name='tree_events'").get().seq,999999);
const sample=after[0];assert.ok(sample);
db.prepare('UPDATE tree_events SET event_type=? WHERE id=?').run('pruning_or_decrement',sample.id);
assert.throws(()=>db.prepare('UPDATE tree_events SET event_type=? WHERE id=?').run('invalid',sample.id),/CHECK/);
db.close();
console.log('tree type migration: rows, indexes, related tables and IDs preserved');
