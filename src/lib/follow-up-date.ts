export function followUpRunAt(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Invalid follow-up date.');
 const calendarDate=new Date(date+'T00:00:00.000Z');
 if(Number.isNaN(calendarDate.getTime())||calendarDate.toISOString().slice(0,10)!==date)throw new Error('Invalid follow-up date.');
 const parsed=new Date(date+'T09:00:00+05:30');
 if(Number.isNaN(parsed.getTime()))throw new Error('Invalid follow-up date.');
 return new Date(Math.max(parsed.getTime(),Date.now())).toISOString();
}
