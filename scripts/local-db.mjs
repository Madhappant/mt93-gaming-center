import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'

// The local adapter executes the published SQL on SQLite. It never uses live data.
export function localDB(file=':memory:'){
  const db=new DatabaseSync(file)
  if(!db.prepare("SELECT name FROM sqlite_schema WHERE name='bookings'").get())
    db.exec(readFileSync('drizzle/0000_bookings.sql','utf8'))
  if(!db.prepare("PRAGMA table_info(bookings)").all().some(c=>c.name==='revision'))
    db.exec(readFileSync('drizzle/0001_revision.sql','utf8'))
  if(!db.prepare("PRAGMA table_info(bookings)").all().some(c=>c.name==='stations'))
    db.exec(readFileSync('drizzle/0002_stations.sql','utf8'))
  if(!db.prepare("SELECT name FROM sqlite_schema WHERE name='booking_events'").get()){
    db.exec('BEGIN IMMEDIATE')
    try{
      db.exec(readFileSync('drizzle/0003_history.sql','utf8'))
      db.exec('COMMIT')
    }catch(error){
      db.exec('ROLLBACK')
      db.close()
      throw error
    }
  }
  function statement(sql,args=[]){
    return {
      bind:(...values)=>statement(sql,values),
      first:async()=>db.prepare(sql).get(...args)??null,
      all:async()=>({results:db.prepare(sql).all(...args)}),
      run:async()=>db.prepare(sql).run(...args)
    }
  }
  return {prepare:statement,close:()=>db.close(),db}
}
