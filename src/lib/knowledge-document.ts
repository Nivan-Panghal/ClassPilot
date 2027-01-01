import { inflateRawSync } from 'node:zlib';
const MAX_ARCHIVE_BYTES=5*1024*1024, MAX_XML_BYTES=2*1024*1024, MAX_TEXT_CHARS=100_000;
function decodeXml(value:string) {
 return value.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'")
 .replace(/&#(\d+);/g,(_,n:string)=>String.fromCodePoint(Math.min(Number(n),0x10ffff)))
 .replace(/&#x([0-9a-f]+);/gi,(_,n:string)=>String.fromCodePoint(Math.min(parseInt(n,16),0x10ffff)));
}
export function extractDocxText(input:Buffer):string {
 if(input.length<22||input.length>MAX_ARCHIVE_BYTES)throw new Error('DOCX file size is invalid.');
 const lower=Math.max(0,input.length-65557);let end=-1;
 for(let offset=input.length-22;offset>=lower;offset--){if(input.readUInt32LE(offset)===0x06054b50){end=offset;break;}}
 if(end<0)throw new Error('Invalid DOCX archive.');
 const entries=input.readUInt16LE(end+10),centralSize=input.readUInt32LE(end+12),centralOffset=input.readUInt32LE(end+16);
 if(!entries||entries>1000||centralOffset+centralSize>input.length||centralOffset>=end)throw new Error('DOCX archive structure is invalid.');
 let cursor=centralOffset,xml:Buffer|undefined;
 for(let index=0;index<entries;index++){
  if(cursor+46>input.length||input.readUInt32LE(cursor)!==0x02014b50)throw new Error('DOCX archive entry is invalid.');
  const flags=input.readUInt16LE(cursor+8),method=input.readUInt16LE(cursor+10),compressedSize=input.readUInt32LE(cursor+20),uncompressedSize=input.readUInt32LE(cursor+24);
  const nameLength=input.readUInt16LE(cursor+28),extraLength=input.readUInt16LE(cursor+30),commentLength=input.readUInt16LE(cursor+32),localOffset=input.readUInt32LE(cursor+42);
  const name=input.subarray(cursor+46,cursor+46+nameLength).toString('utf8');cursor+=46+nameLength+extraLength+commentLength;
  if(name!=='word/document.xml')continue;
  if((flags&1)!==0||![0,8].includes(method)||compressedSize>MAX_XML_BYTES||uncompressedSize>MAX_XML_BYTES||localOffset+30>input.length)
   throw new Error('DOCX document compression is not supported.');
  if(input.readUInt32LE(localOffset)!==0x04034b50)throw new Error('DOCX document entry is invalid.');
  const dataStart=localOffset+30+input.readUInt16LE(localOffset+26)+input.readUInt16LE(localOffset+28),dataEnd=dataStart+compressedSize;
  if(dataStart<0||dataEnd>input.length)throw new Error('DOCX document data is truncated.');
  const compressed=input.subarray(dataStart,dataEnd);
  xml=method===0?Buffer.from(compressed):inflateRawSync(compressed,{maxOutputLength:MAX_XML_BYTES});
  if(xml.length>MAX_XML_BYTES||xml.length!==uncompressedSize)throw new Error('DOCX document size is invalid.');
  break;
 }
 if(!xml)throw new Error('This DOCX file does not contain a readable document.');
 const paragraphs=xml.toString('utf8').replace(/<\/w:p>/g,'\n');
 const text=[...paragraphs.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(match=>decodeXml(match[1])).join(' ').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 if(text.length<80)throw new Error('No readable text was found in this DOCX file.');
 return text.slice(0,MAX_TEXT_CHARS);
}
export async function extractPdfText(input:Buffer):Promise<string> {
 if(input.length<8||input.length>MAX_ARCHIVE_BYTES||input.subarray(0,5).toString('ascii')!=='%PDF-')throw new Error('Invalid PDF file or file exceeds 5 MB.');
 // Cloudflare Workers has no DOMMatrix and cannot load the pdf.js worker on demand.
 // Text extraction never renders, so a placeholder and a bundled worker are enough.
 const runtime=globalThis as unknown as {DOMMatrix?:unknown;pdfjsWorker?:unknown};
 runtime.DOMMatrix??=class {};
 // @ts-expect-error pdf.js ships no type declarations for its worker module.
 runtime.pdfjsWorker??=await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const task=pdfjs.getDocument({data:new Uint8Array(input),useSystemFonts:true,isEvalSupported:false,disableFontFace:true});
 const document=await task.promise;
 try{
  if(document.numPages>100)throw new Error('PDF files are limited to 100 pages.');
  const chunks:string[]=[];let total=0;
  for(let pageNumber=1;pageNumber<=document.numPages;pageNumber++){
   const page=await document.getPage(pageNumber),content=await page.getTextContent();
   const pageText=content.items.filter((item):item is typeof item & {str:string}=>typeof item==='object'&&item!==null&&'str' in item&&typeof item.str==='string').map(item=>item.str).join(' ').replace(/\s+/g,' ').trim();
   if(pageText){const remaining=MAX_TEXT_CHARS-total;if(remaining<=0)break;chunks.push(pageText.slice(0,remaining));total+=Math.min(pageText.length,remaining);}
   page.cleanup();
  }
  const text=chunks.join('\n\n').trim();
  if(text.length<80)throw new Error('No selectable text was found. Scanned PDFs are not supported yet.');
  return text;
 }finally{await document.destroy();}
}
