export const INDIA_TIME_ZONE = 'Asia/Kolkata';
const OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;

export function indiaDateKey(value:number|string):string {
  if(typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const time=typeof value==='number'?value:Date.parse(value);
  return Number.isFinite(time)?new Date(time+OFFSET_MS).toISOString().slice(0,10):'';
}
export function formatIndiaDate(value:string):string {
  const key=indiaDateKey(value);
  if(!key) return '—';
  return new Date(key+'T00:00:00Z').toLocaleDateString('en-IN',{month:'short',day:'numeric',timeZone:'UTC'});
}
export function isDueTodayOrOverdue(value:string, now:number):boolean {
  const key=indiaDateKey(value);
  return Boolean(key && key<=indiaDateKey(now));
}
export function indiaDayStart(now:number):number {
  return Math.floor((now+OFFSET_MS)/DAY_MS)*DAY_MS-OFFSET_MS;
}
