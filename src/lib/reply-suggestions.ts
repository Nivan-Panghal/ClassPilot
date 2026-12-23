import type { Knowledge } from './domain';

const commonWords=new Set(['the','are','and','for','what','when','where','how','can','you','your','our','is','in','to','of','a','an','please','about','with','do','does','i','me']);
function terms(value:string) {
  return new Set((value.toLowerCase().match(/[a-z0-9]+/g)??[]).filter(word=>word.length>2&&!commonWords.has(word)));
}
export function suggestReply(question:string,knowledge:Knowledge[]):{source:string;draft:string}|null {
  const query=terms(question);
  const ranked=knowledge.filter(k=>k.enabled&&k.answer.trim()).map(k=>{
    const title=terms(k.question),content=terms(k.answer);
    let score=0;
    for(const word of query) {
      if(title.has(word)) score+=2;
      else if(content.has(word)) score+=1;
    }
    return {entry:k,score};
  }).sort((a,b)=>b.score-a.score);
  if(!ranked[0]?.score) return null;
  return {source:ranked[0].entry.question,draft:ranked[0].entry.answer};
}
