import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
const brl=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const style={headStyles:{fillColor:[246,166,187],textColor:[74,31,46]},alternateRowStyles:{fillColor:[250,230,231]}}
const br=d=>d.split('-').reverse().join('/')
export function statementPdf(month,rows,cats){
 const d=new jsPDF(),name=id=>cats.find(c=>c.id===id)?.name||'Sem categoria'
 d.setFontSize(16);d.text(`Extrato ${month.split('-').reverse().join('/')}`,14,18)
 const list=[...rows].sort((a,b)=>a.date.localeCompare(b.date))
 autoTable(d,{startY:24,head:[['Data','Descrição','Categoria','Valor']],body:list.map(r=>[br(r.date),r.description,name(r.category_id),brl(r.amount)]),columnStyles:{3:{halign:'right'}},...style})
 const out=list.filter(r=>r.amount<0).reduce((a,r)=>a+Math.abs(r.amount),0),inn=list.filter(r=>r.amount>0).reduce((a,r)=>a+r.amount,0)
 d.setFontSize(11);d.text(`Entradas: ${brl(inn)}   Saídas: ${brl(out)}   Saldo: ${brl(inn-out)}`,14,d.lastAutoTable.finalY+10)
 d.save(`extrato-${month}.pdf`)}
export function reportPdf(month,S,ent,year){
 const d=new jsPDF();d.setFontSize(16);d.text(`Relatório ${month.split('-').reverse().join('/')}`,14,18)
 autoTable(d,{startY:24,head:[['Resumo do mês','Valor']],body:[['Renda',brl(S.renda)],['Compromissos',brl(S.fixos)],['Gastos adicionais',brl(S.adic)],['Total de gasto',brl(S.total)],['Saldo final',brl(S.saldo)],['Guardado nas caixinhas',brl(S.guardado)],['Teto de gastos',brl(S.teto)],['A gastar',brl(S.aGastar)]],columnStyles:{1:{halign:'right'}},...style})
 autoTable(d,{head:[['Gasto por categoria','Total']],body:ent.map(([n,v])=>[n,brl(v)]),columnStyles:{1:{halign:'right'}},...style})
 autoTable(d,{head:[['Mês','Renda','Gasto','Saldo','Guardado']],body:year.map(y=>[y.label,brl(y.renda),brl(y.total),brl(y.saldo),brl(y.guardado)]),...style})
 d.save(`relatorio-${month}.pdf`)}
