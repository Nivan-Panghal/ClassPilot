export function parseCsv(input:string):string[][] {
  const rows:string[][]=[]; let row:string[]=[], cell='', quoted=false;
  for(let i=0;i<input.length;i++) {
    const c=input[i];
    if(c==='"') {
      if(quoted&&input[i+1]==='"'){cell+='"';i++;}
      else quoted=!quoted;
    } else if(c===','&&!quoted) {row.push(cell);cell='';}
    else if((c==='\n'||c==='\r')&&!quoted) {
      if(c==='\r'&&input[i+1]==='\n') i++;
      row.push(cell); if(row.some(Boolean)) rows.push(row); row=[];cell='';
    } else cell+=c;
  }
  if(quoted) throw new Error('Unclosed quoted field.');
  row.push(cell);if(row.some(Boolean)) rows.push(row);
  return rows;
}
export function formatCsv(rows:string[][]):string {
  return rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n');
}
