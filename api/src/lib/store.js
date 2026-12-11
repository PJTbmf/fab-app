/* Fab App progress store: where the records live.
   Two back ends with the same small interface: Azure Table Storage (UK South) for real use, and memory for tests.
   Each record is (table, partition, row) → a plain object. Partitions are a Fab code or a class, so one child's data
   can be read, exported or erased together. */
'use strict';

const TABLES = ['children', 'classes', 'tasks', 'work', 'progress', 'feedback', 'audit'];

class MemoryStore {
  constructor(){ this.t = {}; TABLES.forEach(n => { this.t[n] = new Map(); }); }
  _k(pk, rk){ return pk + '\u0001' + rk; }
  async get(table, pk, rk){ const v = this.t[table].get(this._k(pk, rk)); return v ? JSON.parse(JSON.stringify(v)) : null; }
  async put(table, pk, rk, obj){ this.t[table].set(this._k(pk, rk), JSON.parse(JSON.stringify(Object.assign({}, obj, { pk, rk })))); }
  async del(table, pk, rk){ return this.t[table].delete(this._k(pk, rk)); }
  async list(table, pk){ const out = []; for(const [k, v] of this.t[table]) if(pk == null || k.startsWith(pk + '\u0001')) out.push(JSON.parse(JSON.stringify(v))); return out; }
  async ready(){ return true; }
}

/* Azure Table Storage. Objects are stored as one JSON string column ("j") so the shape can grow without migrations.
   A table entity is limited to 1 MB, well above the per-record limits in rules.js. */
class TableStore {
  constructor(conn, prefix){
    const { TableClient } = require('@azure/data-tables');
    const allowHttp = /UseDevelopmentStorage=true|127\.0\.0\.1|localhost/.test(conn);
    this.c = {}; TABLES.forEach(n => { this.c[n] = TableClient.fromConnectionString(conn, (prefix || 'fab') + n, { allowInsecureConnection:allowHttp }); });
  }
  async ready(){ for(const n of TABLES){ try{ await this.c[n].createTable(); }catch(e){ if(e.statusCode !== 409) throw e; } } return true; }
  _key(s){ return String(s).replace(/[\/\\#?\u0000-\u001f\u007f]/g, '_'); }
  async get(table, pk, rk){ try{ const e = await this.c[table].getEntity(this._key(pk), this._key(rk)); return Object.assign(JSON.parse(e.j || '{}'), { pk, rk }); }catch(e){ if(e.statusCode === 404) return null; throw e; } }
  async put(table, pk, rk, obj){ await this.c[table].upsertEntity({ partitionKey:this._key(pk), rowKey:this._key(rk), j:JSON.stringify(Object.assign({}, obj, { pk, rk })) }, 'Replace'); }
  async del(table, pk, rk){ try{ await this.c[table].deleteEntity(this._key(pk), this._key(rk)); return true; }catch(e){ if(e.statusCode === 404) return false; throw e; } }
  async list(table, pk){
    const opts = pk == null ? {} : { queryOptions:{ filter:`PartitionKey eq '${this._key(pk).replace(/'/g, "''")}'` } };
    const out = []; for await (const e of this.c[table].listEntities(opts)) out.push(JSON.parse(e.j || '{}')); return out;
  }
}

let shared = null;
function getStore(){
  if(shared) return shared;
  const conn = process.env.FAB_STORAGE;
  shared = conn ? new TableStore(conn, process.env.FAB_TABLE_PREFIX) : new MemoryStore();
  return shared;
}
function setStore(s){ shared = s; }

module.exports = { MemoryStore, TableStore, getStore, setStore, TABLES };
