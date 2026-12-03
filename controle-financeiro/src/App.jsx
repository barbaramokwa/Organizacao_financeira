import {useEffect,useState} from 'react'
import {supabase} from './supabase'
import {parseStatement} from './parse'
import {statementPdf,reportPdf} from './pdf'

const brl=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const ym=d=>d.slice(0,7)
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const MESES=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
const TYPES={renda:'Salários',caixinha:'Caixinhas',fixo:'Compromissos',variavel:'Categorias de gasto'}
const SEED=[['Salário Weg','renda'],['Salário Fora','renda'],['AP','caixinha'],['Faculdade','caixinha'],['Enxoval','caixinha'],['Viagens','caixinha'],['Mimos para mim','caixinha'],['Livros','caixinha'],['Aluguel','fixo'],['Internet','fixo'],['Academia','fixo'],['Presentes','variavel','presente'],['Comida','variavel','ifood,restaurante,padaria,mercado,lanche'],['Mimos','variavel','boticario,sephora,perfumaria']]
const key=r=>r.date+'|'+r.description+'|'+(+r.amount)
const Card=({title,extra,children})=><section className="card"><h2>{title}{extra&&<b>{extra}</b>}</h2>{children}</section>
const Row=({k,v,strong})=><div className={'row'+(strong?' strong':'')}><span>{k}</span><span className={v<0?'neg':''}>{brl(v)}</span></div>

export default function App(){
  const [s,setS]=useState(undefined)
  useEffect(()=>{supabase.auth.getSession().then(({data})=>setS(data.session))
    const {data}=supabase.auth.onAuthStateChange((_,x)=>setS(x));return()=>data.subscription.unsubscribe()},[])
  if(s===undefined)return <p className="center">Carregando…</p>
  return s?<Main/>:<Login/>
}

function Login(){
  const [email,setEmail]=useState(''),[pw,setPw]=useState(''),[up,setUp]=useState(false),[msg,setMsg]=useState('')
  const go=async e=>{e.preventDefault();setMsg('')
    const {error}=up?await supabase.auth.signUp({email,password:pw}):await supabase.auth.signInWithPassword({email,password:pw})
    setMsg(error?error.message:up?'Conta criada! Se pedir, confirme o e-mail e entre.':'')}
  return <div className="login"><h1>Controle Financeiro</h1><p>Seu dinheiro organizado, em qualquer aparelho.</p>
    <form onSubmit={go}><input type="email" required placeholder="E-mail" value={email} onChange={e=>setEmail(e.target.value)}/>
    <input type="password" required minLength={6} placeholder="Senha (mín. 6)" value={pw} onChange={e=>setPw(e.target.value)}/>
    <button>{up?'Criar conta':'Entrar'}</button></form>
    {msg&&<p className="msg">{msg}</p>}
    <button className="link" onClick={()=>setUp(!up)}>{up?'Já tenho conta':'Criar uma conta'}</button></div>
}

function Main(){
  const [tab,setTab]=useState('mes'),[month,setMonth]=useState(new Date().toISOString().slice(0,7))
  const [cats,setCats]=useState([]),[tx,setTx]=useState([]),[mv,setMv]=useState({}),[msg,setMsg]=useState('')
  const [nn,setNn]=useState(''),[nt,setNt]=useState('variavel'),[nk,setNk]=useState('')
  const load=async()=>{
    let {data:c}=await supabase.from('categories').select('*').order('position')
    if(!c?.length){const r=await supabase.from('categories').insert(SEED.map((x,i)=>({name:x[0],type:x[1],keywords:x[2]||'',position:i}))).select();c=r.data}
    setCats(c||[])
    const t=await supabase.from('transactions').select('*').order('date',{ascending:false}).range(0,9999);setTx(t.data||[])
    const m=await supabase.from('monthly').select('*').range(0,9999);setMv(Object.fromEntries((m.data||[]).map(r=>[r.month+'|'+r.field,+r.value])))}
  useEffect(()=>{load()},[])
  const sumM=m=>{const v=f=>mv[m+'|'+f]||0,s=t=>cats.filter(c=>c.type===t).reduce((a,c)=>a+v(c.id),0)
    const adic=tx.filter(t=>ym(t.date)===m&&t.amount<0).reduce((a,t)=>a+Math.abs(t.amount),0),total=s('fixo')+adic
    return {renda:s('renda'),guardado:s('caixinha'),fixos:s('fixo'),adic,total,saldo:s('renda')-total,teto:v('teto'),aGastar:v('teto')-adic}}
  const S=sumM(month),mtx=tx.filter(t=>ym(t.date)===month)
  const val=f=>mv[month+'|'+f]||0
  const setVal=async(field,v)=>{const value=+String(v).replace(',','.')||0
    setMv(p=>({...p,[month+'|'+field]:value}))
    const {error}=await supabase.from('monthly').upsert({month,field,value},{onConflict:'user_id,month,field'});if(error)setMsg(error.message)}
  const money=(label,f)=><label className="fld" key={month+f}><span>{label}</span><input inputMode="decimal" defaultValue={val(f)||''} placeholder="0,00" onBlur={e=>setVal(f,e.target.value)}/></label>
  const guess=d=>{const t=norm(d);return cats.filter(c=>c.type==='variavel').find(c=>(c.keywords||'').split(',').some(w=>w.trim()&&t.includes(norm(w.trim()))))?.id||null}
  const onFile=async e=>{const f=e.target.files[0];if(!f)return
    const rows=parseStatement(await f.text())
    if(!rows.length)return setMsg('Não identifiquei lançamentos. Use um extrato em CSV ou OFX.')
    const have=new Set(tx.map(key)),add=rows.filter(r=>!have.has(key(r))).map(r=>({...r,category_id:guess(r.description)}))
    if(add.length){const {error}=await supabase.from('transactions').insert(add);if(error)return setMsg(error.message)}
    setMsg(`${add.length} lançamentos novos, ${rows.length-add.length} repetidos ignorados.`);e.target.value='';load()}
  const setCat=async(id,category_id)=>{setTx(p=>p.map(t=>t.id===id?{...t,category_id}:t));await supabase.from('transactions').update({category_id}).eq('id',id)}
  const byCat={};mtx.filter(t=>t.amount<0).forEach(t=>{const n=cats.find(c=>c.id===t.category_id)?.name||'Sem categoria';byCat[n]=(byCat[n]||0)+Math.abs(t.amount)})
  const ent=Object.entries(byCat).sort((a,b)=>b[1]-a[1]),max=ent[0]?.[1]||1
  const year=month.slice(0,4),yr=MESES.map((l,i)=>({label:l,...sumM(`${year}-${String(i+1).padStart(2,'0')}`)}))
  const addCat=async e=>{e.preventDefault();if(!nn.trim())return
    await supabase.from('categories').insert({name:nn.trim(),type:nt,keywords:nk,position:cats.length});setNn('');setNk('');load()}
  const delCat=async id=>{await supabase.from('categories').delete().eq('id',id);load()}
  const opts=cats.filter(c=>c.type==='variavel')
  return <div className="app">
    <header><h1>Controle Financeiro</h1><input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/></header>
    <main>{msg&&<p className="msg" onClick={()=>setMsg('')}>{msg}</p>}
    {tab==='mes'&&<>
      <Card title="Salários" extra={brl(S.renda)}>{cats.filter(c=>c.type==='renda').map(c=>money(c.name,c.id))}</Card>
      <Card title="Caixinhas" extra={brl(S.guardado)}>{cats.filter(c=>c.type==='caixinha').map(c=>money(c.name,c.id))}</Card>
      <Card title="Compromissos" extra={brl(S.fixos)}>{cats.filter(c=>c.type==='fixo').map(c=>money(c.name,c.id))}</Card>
      <Card title="Cálculo"><Row k="Total gasto (compromissos)" v={S.fixos}/><Row k="Gastos adicionais (extrato)" v={S.adic}/><Row k="Total de gasto" v={S.total}/><Row strong k="Saldo final" v={S.saldo}/></Card>
      <Card title="Disciplina financeira">{money('Teto máximo de gastos','teto')}
        <div className="track"><div className="fill" style={{width:Math.min(100,S.teto?S.adic/S.teto*100:0)+'%'}}/></div>
        <Row k="Gasto" v={S.adic}/><Row strong k="A gastar" v={S.aGastar}/></Card></>}
    {tab==='extrato'&&<>
      <Card title="Importar extrato"><label className="drop">Toque para escolher o extrato (.csv ou .ofx)<input type="file" accept=".csv,.ofx,.txt" hidden onChange={onFile}/></label>
        <button className="ghost" disabled={!mtx.length} onClick={()=>statementPdf(month,mtx,cats)}>Baixar PDF do extrato</button></Card>
      <Card title="Lançamentos do mês" extra={mtx.length+''}>{!mtx.length&&<p className="muted">Nenhum lançamento neste mês.</p>}
        {mtx.map(t=><div className="tx" key={t.id}><small>{t.date.split('-').reverse().join('/')}</small><b className={t.amount<0?'neg':'pos'}>{brl(t.amount)}</b>
          <span>{t.description}</span><select value={t.category_id||''} onChange={e=>setCat(t.id,e.target.value||null)}><option value="">Sem categoria</option>{opts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>)}</Card></>}
    {tab==='rel'&&<>
      <Card title="Gasto por categoria" extra={brl(S.adic)}>{!ent.length&&<p className="muted">Sem gastos neste mês.</p>}
        {ent.map(([n,v])=><div className="bar" key={n}><span>{n}</span><div className="track"><div className="fill" style={{width:v/max*100+'%'}}/></div><span>{brl(v)}</span></div>)}</Card>
      <Card title={`Ano ${year}`}><div className="scroll"><table><thead><tr><th>Mês</th><th>Renda</th><th>Gasto</th><th>Saldo</th></tr></thead>
        <tbody>{yr.map(y=><tr key={y.label}><td>{y.label}</td><td>{brl(y.renda)}</td><td>{brl(y.total)}</td><td className={y.saldo<0?'neg':''}>{brl(y.saldo)}</td></tr>)}</tbody></table></div>
        <Row strong k="Total guardado no ano" v={yr.reduce((a,y)=>a+y.guardado,0)}/></Card>
      <button onClick={()=>reportPdf(month,S,ent,yr)}>Baixar relatório em PDF</button></>}
    {tab==='cfg'&&<>
      {Object.entries(TYPES).map(([t,l])=><Card title={l} key={t}>{cats.filter(c=>c.type===t).map(c=><div className="row" key={c.id}><span>{c.name}</span><button className="ghost sm" onClick={()=>delCat(c.id)}>Remover</button></div>)}</Card>)}
      <Card title="Nova categoria"><form onSubmit={addCat}><input placeholder="Nome" value={nn} onChange={e=>setNn(e.target.value)}/>
        <select value={nt} onChange={e=>setNt(e.target.value)}>{Object.entries(TYPES).map(([t,l])=><option key={t} value={t}>{l}</option>)}</select>
        {nt==='variavel'&&<input placeholder="Palavras-chave (uber, ifood…)" value={nk} onChange={e=>setNk(e.target.value)}/>}<button>Adicionar</button></form></Card>
      <button className="ghost" onClick={()=>supabase.auth.signOut()}>Sair</button></>}
    </main>
    <nav>{[['mes','Mês'],['extrato','Extrato'],['rel','Relatórios'],['cfg','Ajustes']].map(([k,l])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{l}</button>)}</nav>
  </div>
}
