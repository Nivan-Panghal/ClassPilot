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

const LEAD_CSV_FIELDS = new Set(['name','email','phone','program','source','stage','assigned','notes','currentclass','targetexam','preferredbatch','admissiontimeline']);
const LEAD_CSV_ALIASES: Record<string,string> = {
  full_name:'name', student_name:'name', contact_name:'name',
  mobile:'phone', mobile_number:'phone', phone_number:'phone',
  course:'program', course_name:'program',
  status:'stage', enquiry_status:'stage',
  owner:'assigned', assigned_to:'assigned',
  remarks:'notes', comments:'notes',
  currentclass:'currentClass', current_class:'currentClass', education_level:'currentClass',
  targetexam:'targetExam', target_exam:'targetExam', preferredbatch:'preferredBatch', preferred_batch:'preferredBatch',
  admissiontimeline:'admissionTimeline', admission_timeline:'admissionTimeline',
};

export function parseLeadCsv(input:string):Record<string,string>[] {
  const [rawHeader,...lines]=parseCsv(input);
  if(!rawHeader?.length) throw new Error('The CSV file is empty.');
  const header=rawHeader.map(value=>(value.charCodeAt(0)===0xfeff?value.slice(1):value).trim().toLowerCase().replace(/[ -]+/g,'_'));
  const mapped=header.map(value=>LEAD_CSV_ALIASES[value]??(LEAD_CSV_FIELDS.has(value)?value:''));
  if(!mapped.includes('name')) throw new Error('CSV must include a name or full name column.');
  if(mapped.every(value=>!value)) throw new Error('No supported enquiry columns were found.');
  return lines.map((line,index)=>{
    if(line.length>rawHeader.length) throw new Error(`CSV row ${index+2} has more values than the header.`);
    const row:Record<string,string>={name:'',email:'',phone:'',program:'',source:'Other',stage:'New',assigned:'',notes:'',currentClass:'',targetExam:'',preferredBatch:'',admissionTimeline:''};
    mapped.forEach((field,i)=>{if(field) row[field]=line[i]??'';});
    return row;
  }).filter(row=>Object.values(row).some(value=>value.trim()));
}
