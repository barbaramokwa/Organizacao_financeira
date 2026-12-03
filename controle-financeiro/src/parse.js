const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function num(s){s=String(s).replace(/[R$\s]/g,'');let neg=false
 if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}
 if(s.endsWith('-')){neg=true;s=s.slice(0,-1)}
 if(s.includes(',')&&s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.')
 else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,'')
 const v=parseFloat(s);return isNaN(v)?NaN:neg?-Math.abs(v):v}
function iso(s){s=String(s).trim();let m
 if(m=s.match(/^(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})/))return `${m[3]}-${m[2]}-${m[1]}`
 if(m=s.match(/^(\d{4})[\/\-](\d{2})[\/\-](\d{2})/))return `${m[1]}-${m[2]}-${m[3]}`
 if(m=s.match(/^(\d{4})(\d{2})(\d{2})/))return `${m[1]}-${m[2]}-${m[3]}`
 return null}
function ofx(t){return t.split(/<STMTTRN>/i).slice(1).map(b=>{
 const g=r=>{const m=b.match(new RegExp('<'+r+'>([^<\\r\\n]*)','i'));return m?m[1].trim():''}
 return {date:iso(g('DTPOSTED')),description:g('MEMO')||g('NAME'),amount:parseFloat(g('TRNAMT').replace(',','.'))}
}).filter(x=>x.date&&!isNaN(x.amount))}
function split(l,sep){const o=[];let c='',q=false
 for(const ch of l){if(ch==='"')q=!q;else if(ch===sep&&!q){o.push(c);c=''}else c+=ch}
 o.push(c);return o.map(x=>x.trim())}
function csv(t){
 const lines=t.split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return[]
 const sep=(lines[0].match(/;/g)||[]).length>=(lines[0].match(/,/g)||[]).length?';':','
 const rows=lines.map(l=>split(l,sep))
 let hi=rows.findIndex(r=>r.length>2&&r.some(c=>/data|date/.test(norm(c))))
 let iD=-1,iT=-1,iV=-1,iC=-1,iDb=-1
 if(hi>=0)rows[hi].forEach((c,i)=>{const h=norm(c)
  if(/data|date/.test(h)&&iD<0)iD=i
  else if(/descri|historico|lancamento|memo|estabelecimento|title/.test(h)&&iT<0)iT=i
  else if(/credito/.test(h))iC=i
  else if(/debito/.test(h))iDb=i
  else if(/valor|amount|quantia/.test(h)&&iV<0)iV=i})
 if(iD<0||iT<0||(iV<0&&iC<0&&iDb<0)){hi=-1
  const r=rows.find(r=>r.some(c=>iso(c)))||rows[0]
  iD=r.findIndex(c=>iso(c))
  iV=r.findIndex((c,i)=>i!==iD&&!isNaN(num(c))&&/[,.]\d{2}$/.test(c))
  iT=r.reduce((b,c,i)=>(i!==iD&&i!==iV&&c.length>(r[b]||'').length)?i:b,0)}
 const out=[]
 for(const r of rows.slice(hi+1)){
  const date=iso(r[iD]||'');if(!date)continue
  let v=iV>=0?num(r[iV]):NaN
  if(isNaN(v)){const c=iC>=0?num(r[iC]):0,d=iDb>=0?num(r[iDb]):0;v=(isNaN(c)?0:c)-Math.abs(isNaN(d)?0:d)}
  if(isNaN(v))continue
  out.push({date,description:r[iT]||'(sem descrição)',amount:v})}
 return out}
export const parseStatement=t=>/<STMTTRN>/i.test(t)?ofx(t):csv(t)
