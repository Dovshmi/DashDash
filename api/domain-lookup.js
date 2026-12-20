// Development-only endpoint. Authenticate and rate-limit at the organizational
// gateway before enabling it; no custom resolvers or user-supplied URLs.
import dns from 'node:dns/promises';
import {isIP, BlockList} from 'node:net';
import {domainToASCII} from 'node:url';

const TYPES=['A','AAAA','CNAME','MX','TXT','NS','SOA','PTR'];
const private4=new BlockList();
for (const [ip,n] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]]) private4.addSubnet(ip,n,'ipv4');
const global6=new BlockList();global6.addSubnet('2000::',3,'ipv6');
const private6=new BlockList();
for(const [ip,n] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]]) private6.addSubnet(ip,n,'ipv6');
export function publicTarget(input){
  if(typeof input!=='string'||input.length>253)throw Error('Invalid target');
  const value=input.trim().replace(/\.$/,'').toLowerCase();
  const ip=isIP(value);
  if(ip){
    if(ip===4?private4.check(value,'ipv4'):!global6.check(value,'ipv6')||private6.check(value,'ipv6'))throw Error('Public IP required');
    return {value,kind:'ip',ip};
  }
  const name=domainToASCII(value);
  if(!name.includes('.')||name.length>253||!name.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||/^\d+$/.test(name.split('.').at(-1))||/\.(local|internal|localhost|test|invalid|lan|home|corp|onion)$/.test(name)||/[\/:@?#\\]/.test(value))throw Error('Public DNS name required');
  return {value:name,kind:'domain',ip:0};
}
function safeURL(value){
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||publicTarget(u.hostname).kind!=='domain')throw Error('Invalid registry URL');
  return u;
}
async function fetchJSON(url,hosts,fetcher=fetch){
  for(let i=0;i<5;i++){
    const u=safeURL(url);
    if(!hosts.has(u.hostname))throw Error('Unapproved registry redirect');
    const r=await fetcher(u,{redirect:'manual',signal:AbortSignal.timeout(7000),headers:{Accept:'application/rdap+json, application/json'}});
    if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){url=new URL(r.headers.get('location'),u).href;await r.body?.cancel();continue;}
    if(!r.ok){await r.body?.cancel();throw Error('Registry HTTP '+r.status);}
    const reader=r.body.getReader();let length=0;const chunks=[];
    try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>2_000_000)throw Error('Response too large');chunks.push(Buffer.from(value));}}
    finally{await reader.cancel().catch(()=>{});}
    return {data:JSON.parse(Buffer.concat(chunks).toString()),url:u};
  }
  throw Error('Too many redirects');
}
export function endpoints(data,target){
  const hosts=new Set();const matches=[];
  for(const [keys,urls] of data.services??[]){
    const valid=[];
    for(const url of urls){try{const u=safeURL(url);if(u.search)continue;hosts.add(u.hostname);valid.push(u.href.replace(/\/$/,'')+'/');}catch{}}
    for(const key of keys){
      let score=-1;
      if(target.kind==='domain'){
        const suffix=key.toLowerCase();if(target.value===suffix||target.value.endsWith('.'+suffix))score=suffix.split('.').length;
      }else{
        try{const [address,prefix]=key.split('/');const family=target.ip===4?'ipv4':'ipv6';const list=new BlockList();if(isIP(address)!==target.ip)continue;list.addSubnet(address,Number(prefix),family);if(list.check(target.value,family))score=Number(prefix);}catch{}
      }
      if(score>=0&&valid.length)matches.push({score,valid});
    }
  }
  if(!matches.length)throw Error('No HTTPS RDAP registry');
  const max=Math.max(...matches.map(x=>x.score));
  return {urls:[...new Set(matches.filter(x=>x.score===max).flatMap(x=>x.valid))],hosts};
}
const clip=x=>String(x??'').slice(0,1000);
export async function lookupDNS(target,record,resolver=new dns.Resolver({timeout:3000,tries:1})){
  if(target.ip&&!['PTR','ALL'].includes(record))throw Error('Use PTR or ALL for an IP');
  const types=target.ip?['PTR']:record==='ALL'?TYPES.filter(x=>x!=='PTR'):[record];
  const results=await Promise.all(types.map(async type=>{
    try{
      let values;
      if(target.ip)values=await resolver.reverse(target.value);
      else if(type==='A'||type==='AAAA')values=await resolver[type==='A'?'resolve4':'resolve6'](target.value,{ttl:true});
      else if(type==='SOA')values=[await resolver.resolveSoa(target.value)];
      else values=await resolver.resolve(target.value,type);
      const rows=values.slice(0,64).map(v=>({name:target.value,type,ttl:typeof v?.ttl==='number'?v.ttl:null,
        value:clip(type==='MX'?v.priority+' '+v.exchange:type==='SOA'?[v.nsname,v.hostmaster,v.serial,v.refresh,v.retry,v.expire,v.minttl].join(' '):Array.isArray(v)?v.join(' '):v?.address??v)}));
      return {type,rows,status:rows.length?'OK':'No records'};
    }catch(e){return {type,rows:[],status:clip(e.code||'DNS lookup failed')};}
  }));
  return {rows:results.flatMap(x=>x.rows).slice(0,100),statuses:Object.fromEntries(results.map(x=>[x.type,x.status]))};
}
export async function lookupRDAP(target,fetcher=fetch){
  const file=target.ip?'ipv'+target.ip+'.json':'dns.json';
  const {data}=await fetchJSON('https://data.iana.org/rdap/'+file,new Set(['data.iana.org']),fetcher);
  const {urls,hosts}=endpoints(data,target);
  // One official endpoint per request, to bound runtime.
  const r=await fetchJSON(urls[0]+target.kind+'/'+encodeURIComponent(target.value),hosts,fetcher);
  const fields=[['Registry',r.url.hostname]];
  for(const [k,label] of Object.entries({ldhName:'Domain',unicodeName:'Unicode name',name:'Network / name',handle:'Handle',type:'Type',country:'Country code',startAddress:'Start IP',endAddress:'End IP',ipVersion:'IP version',status:'Status'})){
    if(r.data[k])fields.push([label,clip(Array.isArray(r.data[k])?r.data[k].join(', '):r.data[k])]);
  }
  for(const e of (r.data.events??[]).slice(0,20))fields.push([clip(e.eventAction),clip(e.eventDate)]);
  for(const n of (r.data.nameservers??[]).slice(0,20))if(n.ldhName)fields.push(['Name server',clip(n.ldhName)]);
  for(const e of (r.data.entities??[]).slice(0,20))if(e.roles?.includes('registrar'))for(const v of e.vcardArray?.[1]??[])if(['fn','org'].includes(v[0]))fields.push(['Registrar',clip(v[3])]);
  return {fields:fields.slice(0,50)};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required'});}
  // Disabled by default; only activate behind approved authentication/rate limiting.
  if(process.env.POCKET_DOMAIN_API_ENABLED!=='true')return res.status(503).json({error:'Domain API disabled'});
  try{
    const {target:input,mode,record='ALL'}=typeof req.body==='string'?JSON.parse(req.body):req.body??{};
    if(!['dns','rdap'].includes(mode)||![...TYPES,'ALL'].includes(record))throw Error('Invalid mode or record');
    const target=publicTarget(input);
    const result=mode==='dns'?await lookupDNS(target,record):await lookupRDAP(target);
    const output={target:target.value,mode,...result};
    if(Buffer.byteLength(JSON.stringify(output))>65536)throw Error('Result too large; choose a single record type');
    return res.status(200).json(output);
  }catch(e){return res.status(400).json({error:clip(e.message)});}
}
