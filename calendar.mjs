import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const DAY = 86400000;
const own = (o,k) => Object.hasOwn(o,k);
function day(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('Expected ISO calendar date');
  const t = Date.parse(s);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10) !== s) throw Error('Invalid calendar date: '+s);
  return t / DAY;
}
const date = d => new Date(d*DAY).toISOString().slice(0,10);
const weekday = d => ((d+3)%7+7)%7+1;
const fail = m => { throw Error(m); };
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const object = x => x && typeof x === 'object' && !Array.isArray(x);
function dateSet(a, field) {
  const s = new Set();
  if (a === undefined) return s;
  if (!Array.isArray(a)) fail(field+' must be an array');
  for (const d of a) {
    const t=day(d);
    if (s.has(t)) fail('Duplicate '+field+' date: '+d);
    s.add(t);
  }
  return s;
}
function expand(entries, from, through) {
  if (!Array.isArray(entries) || entries.length > 500) fail('Schedule must be an array of at most 500 series');
  const series = new Map();
  for (const row of entries) {
    if (!object(row) || typeof row.id !== 'string' || !/^[\w.-]{1,80}$/.test(row.id)) fail('Series needs a valid id');
    if (series.has(row.id)) fail('Duplicate series id: '+row.id);
    for(const k of Object.keys(row)) if (!['id','start','until','everyWeeks','weekdays','skip','add'].includes(k)) fail('Unknown series field: '+k);
    const start=day(row.start), until=own(row,'until') ? day(row.until) : Infinity;
    const step=own(row,'everyWeeks') ? row.everyWeeks : 1, days=row.weekdays;
    if (until < start || !Number.isInteger(step) || step<1 || step>52 ||
        !Array.isArray(days) || days.length===0 || new Set(days).size!==days.length ||
        days.some(x=>!Number.isInteger(x)||x<1||x>7)) fail('Invalid recurrence for '+row.id);
    const skip=dateSet(row.skip,'skip'), add=dateSet(row.add,'add');
    const anchor=start-weekday(start)+1;
    const rule = d => d>=start && d<=until && days.includes(weekday(d)) && Math.floor((d-anchor)/7)%step===0;
    for(const d of skip) {
      if(add.has(d)) fail('Conflicting skip and add for '+row.id+' '+date(d));
      if(!rule(d)) fail('Skip does not match recurrence for '+row.id+' '+date(d));
    }
    for(const d of add) if(rule(d)) fail('Add duplicates recurrence for '+row.id+' '+date(d));
    const dates=new Map();
    for(let d=from;d<=through;d++) {
      if (skip.has(d)) continue;
      if (add.has(d)) dates.set(d,'added exception');
      else if(rule(d)) dates.set(d,'weekly rule');
    }
    series.set(row.id,dates);
  }
  return series;
}
export function diff(before, after, from, through) {
  const lo=day(from), hi=day(through);
  if(hi<lo || hi-lo>=366) fail('Review window must contain 1–366 dates');
  const a=expand(before,lo,hi), b=expand(after,lo,hi);
  const changes=[];
  for (const series of new Set([...a.keys(),...b.keys()])) {
    const x=a.get(series)??new Map(), y=b.get(series)??new Map();
    for (const d of new Set([...x.keys(),...y.keys()])) {
      const before=x.get(d)??null, after=y.get(d)??null;
      if(before!==after) changes.push({date:date(d),series,change:!before?'added':!after?'removed':'source-changed',before,after});
    }
  }
  changes.sort((x,y)=>compare(x.date,y.date)||compare(x.series,y.series));
  return {from,through,changes};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [oldPath,newPath,from,through,flag,...rest]=process.argv.slice(2);
    if (!through || (flag!==undefined && flag!=='--check') || rest.length)
      fail('Usage: node calendar.mjs BEFORE.json AFTER.json FROM THROUGH [--check]');
    const read=p=>JSON.parse(readFileSync(p,'utf8'));
    const result=diff(read(oldPath),read(newPath),from,through);
    console.log(JSON.stringify(result,null,2));
    if(flag==='--check' && result.changes.length) process.exitCode=1;
  } catch(e) {
    console.error('calendar:',e.message); process.exitCode=2;
  }
}
