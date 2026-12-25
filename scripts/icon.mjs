// Zeichnet das App-Symbol : node scripts/icon.mjs   (braucht Edge, nur bei Aenderungen noetig)
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const LEAF='M0 .9C.1 .5 .35 .62 .62 .56C.5 .3 .62 .1 1 -.05C.66 -.16 .5 -.32 .44 -.46C.3 -.42 .16 -.7 0 -1C-.16 -.7 -.3 -.42 -.44 -.46C-.5 -.32 -.66 -.16 -1 -.05C-.62 .1 -.5 .3 -.62 .56C-.35 .62 -.1 .5 0 .9Z';
const leaf=(x,y,r,a,f)=>`<path d="${LEAF}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)}) scale(${r.toFixed(1)})" fill="${f}"/><path d="M0 .8L0 -.6" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)}) scale(${r.toFixed(1)})" stroke="#c9d3a4" stroke-opacity=".35" stroke-width=".09"/>`;
const G=['#46683c','#5b8450','#77a062','#38562f'];
function spiral(x,y,r,dir){let p='';for(let i=0;i<=34;i++){const a=i/34*4.2*Math.PI,q=r*(1-i/40);p+=(i?'L':'M')+(x+dir*q*Math.sin(a)).toFixed(1)+' '+(y-q*Math.cos(a)).toFixed(1)}return p}
function column(cx,gy,h,w,rec,on,seed){
  let q=seed*7919+13;const rnd=()=>{q=(q*16807)%2147483647;return q/2147483647};
  const b=w*.3,cap=w*.42,y0=gy-b,y1=gy-h+cap,T=.84,fill=on?'url(#mOn)':'url(#mOff)',ed=on?'#6d5a38':'#20261f';
  let o=`<rect x="${cx-w*.68}" y="${gy-w*.14}" width="${w*1.36}" height="${w*.14}" fill="${fill}"/><rect x="${cx-w*.6}" y="${gy-b}" width="${w*1.2}" height="${w*.17}" rx="${w*.085}" fill="${fill}"/>`;
  o+=`<path d="M${cx-w/2} ${y0}C${cx-w/2} ${y0-(y0-y1)*.4} ${cx-w*T/2} ${y1+(y0-y1)*.2} ${cx-w*T/2} ${y1}H${cx+w*T/2}C${cx+w*T/2} ${y1+(y0-y1)*.2} ${cx+w/2} ${y0-(y0-y1)*.4} ${cx+w/2} ${y0}Z" fill="${fill}"/>`;
  for(let k=1;k<7;k++){const u=-Math.cos(k/7*Math.PI)*w/2;o+=`<path d="M${cx+u} ${y0-3}L${cx+u*T} ${y1+4}" stroke="${ed}" stroke-opacity=".55" stroke-width="${Math.max(1,w*.035)}" stroke-linecap="round"/>`}
  const vy=y1-w*.12,vr=w*.21;
  o+=`<rect x="${cx-w*.5}" y="${y1-w*.27}" width="${w}" height="${w*.24}" fill="${fill}"/><rect x="${cx-w*.66}" y="${gy-h}" width="${w*1.32}" height="${w*.15}" fill="${fill}"/>`;
  for(const d of[-1,1])o+=`<circle cx="${cx+d*w*.52}" cy="${vy}" r="${vr}" fill="${on?(d<0?'#f1dfb6':'#b99c67'):(d<0?'#7c8073':'#4b5148')}"/><path d="${spiral(cx+d*w*.52,vy,vr*.86,d)}" fill="none" stroke="${ed}" stroke-width="${Math.max(1,w*.03)}"/>`;
  if(rec==null)return o;
  /* Efeu: Rankenhöhe = Erholung in Prozent der Säule */
  const top=h*rec/100,ph=rnd()*6,k=5.2/w*.55;let vine='',lv='',pen=false;
  for(let y=0;y<=top;y+=3){const a=y*k+ph,x=cx+Math.sin(a)*w*.53;if(Math.cos(a)>-.15){vine+=(pen?'L':'M')+x.toFixed(1)+' '+(gy-y).toFixed(1);pen=true}else pen=false}
  const st=Math.max(4,w*.13);
  for(let y=st*.5;y<=top-w*.1;y+=st){const a=y*k+ph;if(Math.cos(a)<-.25)continue;const x=cx+Math.sin(a)*w*.53+(rnd()-.5)*w*.3;lv+=leaf(x,gy-y,w*(.12+rnd()*.09)*(1-.3*y/h),(rnd()-.5)*150,G[Math.floor(rnd()*4)])}
  for(let k=0;k<5;k++)lv+=leaf(cx+(k-2)*w*.3,gy-w*.06-rnd()*w*.1,w*.17,(rnd()-.5)*120,G[k%4]);
  return o+`<g${on?'':' opacity=".72"'}><path d="${vine}" fill="none" stroke="#5a4a2f" stroke-width="${Math.max(1.4,w*.05)}"/>${lv}</g>`;
}
const defs = '<linearGradient id="mOn"><stop stop-color="#fff0cd"/><stop offset=".45" stop-color="#e2cb9b"/><stop offset="1" stop-color="#8c7248"/></linearGradient><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#1a231d"/><stop offset="1" stop-color="#0a0e10"/></linearGradient><linearGradient id="moon" x2="1" y2="1"><stop stop-color="#3b4238"/><stop offset="1" stop-color="#1c241e"/></linearGradient>';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${defs}</defs><rect width="512" height="512" fill="url(#bg)"/><circle cx="256" cy="236" r="168" fill="url(#moon)"/><rect x="193" y="143" width="126" height="12" fill="#b99c67"/>${column(256, 424, 336, 150, 92, true, 5)}</svg>`;
const dir = mkdtempSync(join(tmpdir(), 'stoa-icon-')), edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
for (const s of [180, 192, 512]) {
  const f = join(dir, `${s}.html`);
  writeFileSync(f, `<style>html,body{margin:0;overflow:hidden}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`);
  execFileSync(edge, ['--headless', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(dir, 'p')}`, '--force-device-scale-factor=1', `--window-size=${s},${s}`, `--screenshot=${join(root, 'icons', s + '.png')}`, pathToFileURL(f).href], { timeout: 25_000, stdio: 'ignore' });
}
console.log('Symbole geschrieben.');
