import 'server-only';
import { lookup } from 'node:dns/promises';
import https from 'node:https';
import { isIP } from 'node:net';
import { load } from 'cheerio';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { adminDb, check, HttpError } from './server';
import { embed } from './ai';
export function splitText(text: string, size=2200, overlap=250) {
  const normalized=text.replace(/\u0000/g,'').replace(/[ \t]+/g,' ').trim();
  const chunks: string[]=[];
  for(let i=0;i<normalized.length;i+=size-overlap) chunks.push(normalized.slice(i,i+size));
  return chunks;
}
function publicIPv4(ip: string) {
  if (isIP(ip)!==4) return false;
  const [a,b]=ip.split('.').map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 || (a===169&&b===254) || (a===172&&b>=16&&b<=31) || (a===192&&(b===168||b===0)) || (a===100&&b>=64&&b<=127) || (a===198&&(b===18||b===19)));
}
export async function websiteText(raw: string) {
  const url=new URL(raw);
  if(url.protocol!=='https:' || url.username || url.password || (url.port&&url.port!=='443')) throw new HttpError(400,'Use a public HTTPS website URL.');
  const addresses=await lookup(url.hostname,{all:true,family:4});
  if(!addresses.length || addresses.some(a=>!publicIPv4(a.address))) throw new HttpError(400,'This website address is not allowed.');
  // Pin DNS to the validated public address. Redirects are deliberately not followed.
  const html=await new Promise<string>((resolve,reject)=>{
    const req=https.get(url,{lookup:(_host,_options,callback)=>callback(null,addresses[0].address,4),headers:{'User-Agent':'DeskMindKnowledgeImporter/1.0'},timeout:12000},res=>{
      if(res.statusCode!==200 || !res.headers['content-type']?.includes('text/html')) { res.resume(); reject(new HttpError(400,'URL must return an HTML page directly (no redirects).')); return; }
      const buffers: Buffer[]=[]; let size=0;
      res.on('data',(chunk:Buffer)=>{size+=chunk.length; if(size>2_000_000) { req.destroy(); reject(new HttpError(413,'Website is too large.')); } else buffers.push(chunk);});
      res.on('end',()=>resolve(Buffer.concat(buffers).toString('utf8')));
      res.on('error',reject);
    });
    req.on('timeout',()=>req.destroy(new Error('Import timed out'))); req.on('error',reject);
  });
  const $=load(html); $('script,style,nav,footer,header,noscript,iframe').remove(); return $('body').text();
}
export async function ingest(documentId: string) {
  const db=adminDb(); const {data:claimed,error:claimError}=await db.rpc('claim_ingestion',{p_document:documentId}); check(claimError); if(!claimed) return;
  const {data:doc,error}=await db.from('documents').select('*').eq('id',documentId).single(); check(error); if(!doc) return;
  try {
    check((await db.from('documents').update({status:'processing',error:null}).eq('id',documentId)).error);
    let text='';
    if(doc.source_url) text=await websiteText(doc.source_url);
    else {
      const {data:file,error}=await db.storage.from('knowledge').download(doc.storage_path); check(error); if(!file) throw new Error('Missing upload');
      const buffer=Buffer.from(await file.arrayBuffer()); const ext=doc.name.split('.').pop()?.toLowerCase();
      if(ext==='txt') text=buffer.toString('utf8');
      else if(ext==='docx') text=(await mammoth.extractRawText({buffer})).value;
      else if(ext==='pdf') { const parser=new PDFParse({data:buffer}); try { text=(await parser.getText()).text; } finally { await parser.destroy(); } }
      else throw new Error('Unsupported file');
    }
    if(text.length>300_000) throw new HttpError(413,'Document text exceeds 300,000 characters. Split it into smaller files.');
    const chunks=splitText(text); if(!chunks.length) throw new HttpError(400,'No readable text found. Scanned PDFs need OCR before upload.');
    check((await db.from('document_chunks').delete().eq('document_id',documentId)).error);
    for(let i=0;i<chunks.length;i+=24) { const batch=chunks.slice(i,i+24); const vectors=await embed(batch); check((await db.from('document_chunks').insert(batch.map((content,j)=>({workspace_id:doc.workspace_id,document_id:documentId,content,embedding:JSON.stringify(vectors[j])})))).error); }
    check((await db.from('documents').update({status:'ready',chunk_count:chunks.length,error:null}).eq('id',documentId)).error);
    check((await db.from('ingestion_jobs').update({status:'complete'}).eq('document_id',documentId)).error);
  } catch(e) {
    console.error(`Ingestion failed for "${doc.name}":`, e instanceof Error ? e.message : e);
    await db.from('documents').update({status:'failed',error:e instanceof HttpError?e.message:'Processing failed: '+(e instanceof Error?e.message:'unknown error').slice(0,300)}).eq('id',documentId);
    await db.from('ingestion_jobs').update({status:'failed'}).eq('document_id',documentId);
  }
}