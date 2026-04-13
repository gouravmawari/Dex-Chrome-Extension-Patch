import{c as n}from"./sidepanel-CEIr4TAW.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]],k=n("Check",d);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["rect",{width:"14",height:"14",x:"8",y:"8",rx:"2",ry:"2",key:"17jyea"}],["path",{d:"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",key:"zix9uf"}]],y=n("Copy",g);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const h=[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]],C=n("ExternalLink",h);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u=[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]],L=n("X",u),m=e=>e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),_=e=>{function c(s){const t=/(```[\S\s]*?```|`.*?`)|\\\[([\S\s]*?[^\\])\\]|\\\((.*?)\\\)/g;return s.replaceAll(t,(i,o,l,$)=>o||(l?`$$${l.trim()}$$`:$?`$${$}$`:i))}function r(s){return s.replaceAll("$\\ce{","$\\\\ce{").replaceAll("$\\pu{","$\\\\pu{")}const a=[];e=e.replace(/(```[\s\S]*?```|`[^`\n]+`)/g,(s,t)=>(a.push(t),`<<CODE_BLOCK_${a.length-1}>>`));const p=[];return e=e.replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\(.*?\\\))/g,s=>(p.push(s),`<<LATEX_${p.length-1}>>`)),e=e.replace(/\$(?=\d)/g,"\\$"),e=e.replace(/<<LATEX_(\d+)>>/g,(s,t)=>p[parseInt(t)]),e=e.replace(/<<CODE_BLOCK_(\d+)>>/g,(s,t)=>a[parseInt(t)]),e=c(e),e=r(e),e},b=e=>e.replace(/([@/])\[(.*?)\]\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g,(c,r,a)=>`<span class="bg-[rgba(42,39,60,0.07)] rounded-[6px]">${r}${a}</span>`),x=e=>{const r=e.trim().split(`
`);if(r.length<3)return e;const a=r[0].trim(),p=r[r.length-1].trim(),s=a.match(/^```(\w*)$/);if(!s||p!=="```")return e;const t=s[1].toLowerCase();return t&&t!=="markdown"&&t!=="md"&&t!=="text"?e:r.slice(1,-1).join(`
`)},M=e=>e.replace(/\[tab:(\d+):text:([^\]]+)\]/g,(c,r,a)=>{try{return`[${a}](tab:${r}:text:${encodeURIComponent(a)})`}catch{return`[${a}](tab:${r}:text:${a})`}}).replace(/\[pdftab:(\d+):pdfpage:(\d+)\]/g,(c,r,a)=>`[Page ${a}](pdftab:${r}:pdfpage:${a})`).replace(/\[tab:(\d+):reload\]/g,(c,r)=>`[Tab ${r}](tab:${r}:reload)`).replace(/\[tab:(\d+)\]/g,(c,r)=>`[Tab ${r}](tab:${r})`),E=e=>b(_(m(e))),T=e=>e.replace(/\(tab:(\d+):text:([^\)]+)\)/g,(c,r,a)=>{try{return`(tab:${r}:text:${a})`}catch{return`(tab:${r}:text:${a})`}});export{k as C,C as E,L as X,y as a,_ as b,b as c,T as d,M as e,E as p,x as s};
