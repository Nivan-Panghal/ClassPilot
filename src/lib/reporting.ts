export type ReportLead = { created:string; stage:string };
export type ReportMessage = { conversation:string; sender:string; created:string };
function timestamp(value:string):number { const parsed=Date.parse(value); return Number.isFinite(parsed)?parsed:0; }
export function buildDailyEnquiryTrend(leads:ReportLead[],days:number,now:number):Array<{date:string;label:string;count:number}> {
  const safeDays=Math.max(1,Math.min(90,Math.floor(days)||1));
  const start=new Date(now); start.setUTCHours(0,0,0,0); start.setUTCDate(start.getUTCDate()-safeDays+1);
  const counts=new Map<string,number>();
  for(let i=0;i<safeDays;i++){const date=new Date(start);date.setUTCDate(start.getUTCDate()+i);counts.set(date.toISOString().slice(0,10),0);}
  for(const lead of leads){const time=timestamp(lead.created);if(!time||time<start.getTime()||time>now)continue;const key=new Date(time).toISOString().slice(0,10);if(counts.has(key))counts.set(key,(counts.get(key)??0)+1);}
  return [...counts].map(([date,count])=>({date,label:safeDays<=14?date.slice(5):new Date(date+'T00:00:00.000Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'}),count}));
}
export function getFirstResponseMinutes(messages:ReportMessage[],since:number,until:number):number[] {
  const conversations=new Map<string,ReportMessage[]>();
  for(const message of messages){const time=timestamp(message.created);if(!time||time>until)continue;const rows=conversations.get(message.conversation)??[];rows.push(message);conversations.set(message.conversation,rows);}
  const results:number[]=[];
  for(const rows of conversations.values()){
    rows.sort((a,b)=>timestamp(a.created)-timestamp(b.created));
    for(let i=0;i<rows.length;i++){
      if(rows[i].sender!=='Visitor')continue;
      const incoming=timestamp(rows[i].created);if(incoming<since||incoming>until)continue;
      const reply=rows.slice(i+1).find(message=>message.sender==='Agent');
      if(reply){const delta=timestamp(reply.created)-incoming;if(delta>=0&&delta<=30*86400000)results.push(delta/60000);break;}
    }
  }
  return results;
}
