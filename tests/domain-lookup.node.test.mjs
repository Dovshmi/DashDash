import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTarget,endpoints,lookupDNS,lookupRDAP} from '../api/domain-lookup.js';
test('external targets are restricted',()=>{
 for(const target of ['127.0.0.1','192.168.1.1','::1','::ffff:192.168.1.1','2001:db8::1','service.local','https://example.com','x.com:23'])assert.throws(()=>publicTarget(target));
 assert.equal(publicTarget('Example.COM.').value,'example.com');
});
test('longest bootstrap prefix',()=>{
 const data={services:[[['8.0.0.0/8'],['https://a.example.com/']],[['8.8.8.0/24'],['https://b.example.com/']]]};
 assert.deepEqual(endpoints(data,publicTarget('8.8.8.8')).urls,['https://b.example.com/']);
});
test('structured DNS and PTR',async()=>{
 const mock={resolve4:async()=>[{address:'8.8.8.8',ttl:42}],reverse:async()=>['dns.google']};
 assert.equal((await lookupDNS(publicTarget('example.com'),'A',mock)).rows[0].ttl,42);
 assert.equal((await lookupDNS(publicTarget('8.8.8.8'),'ALL',mock)).rows[0].value,'dns.google');
});
test('authoritative registry and safe redirects',async()=>{
 const responses=[new Response(JSON.stringify({services:[[['com'],['https://a.example.com/']]]})),new Response(JSON.stringify({ldhName:'example.com'}))];
 const result=await lookupRDAP(publicTarget('example.com'),async()=>responses.shift());
 assert.deepEqual(result.fields,[['Registry','a.example.com'],['Domain','example.com']]);
});
