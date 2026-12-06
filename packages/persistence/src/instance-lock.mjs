import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, realpathSync, statSync, lstatSync } from 'node:fs';
import { dirname, basename, join, resolve } from 'node:path';

// Use SQLite's OS-backed writer lock on a separate, persistent companion file.
// Never unlink the companion: another process could still hold its inode open.
// No PID guessing, expiry, heartbeat, or stale-file deletion is necessary.
export function acquireInstanceLock(filename) {
  if(filename===':memory:')return {databasePath:filename,release(){}};
  const requested=resolve(filename);
  mkdirSync(dirname(requested),{recursive:true});
  let canonical;
  try{
    canonical=realpathSync.native(requested);
    const info=statSync(canonical);
    if(!info.isFile()||info.nlink!==1)throw Error('Database must be a regular file without hard-link aliases');
  }catch(error){
    if(error.code!=='ENOENT')throw error;
    // Reject dangling links instead of constructing a different lock identity.
    try{lstatSync(requested);throw Error('Database path has a dangling alias');}
    catch(probe){if(probe.code!=='ENOENT')throw probe;}
    canonical=join(realpathSync.native(dirname(requested)),basename(requested));
  }
  // SQLite on Windows normally uses case-insensitive file names. The companion
  // resides beside the canonical DB; filesystem case rules apply to both names.
  if(canonical.toLowerCase().endsWith('.instance-lock.sqlite'))throw Error('Reserved instance lock file suffix');
  const lockPath=canonical+'.instance-lock.sqlite';
  try{
    const info=lstatSync(lockPath);
    if(!info.isFile()||info.nlink!==1)throw Error('Invalid instance lock companion file');
  }catch(error){if(error.code!=='ENOENT')throw error;}
  const lock=new DatabaseSync(lockPath,{timeout:0,allowExtension:false});
  try{
    lock.exec('PRAGMA busy_timeout = 0');
    lock.exec('BEGIN IMMEDIATE');
  }catch(error){
    lock.close();
    throw new Error('Cannot acquire exclusive Agent Office database instance lock',{cause:error});
  }
  let released=false;
  return {databasePath:canonical,release(){
    if(released)return;
    // Closing rolls back the empty transaction and releases the OS lock.
    lock.close();
    released=true;
  }};
}
