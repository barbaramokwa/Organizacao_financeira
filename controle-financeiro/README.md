# Controle Financeiro (React + Supabase + Vercel)

Baseado na planilha "Controle Financeiro 2026": Salários, Caixinhas, Compromissos, Cálculo, gasto por categoria e Disciplina financeira. Login por e-mail, dados salvos por usuário, importação de extrato (CSV/OFX) e PDF.

## 1. Supabase
1. Crie um projeto em supabase.com.
2. SQL Editor > cole `supabase/schema.sql` > Run (cria tabelas e regras de segurança RLS).
3. Settings > API: copie a **Project URL** e a chave **anon public**.
4. Authentication > Providers > Email: deixe ativo (desative "Confirm email" se quiser entrar sem confirmar).

## 2. Rodar local
```
cp .env.example .env     # preencha as duas variáveis
npm install
npm run dev
```

## 3. GitHub e Vercel
1. Suba esta pasta para um repositório no GitHub (o `.env` não vai, está no `.gitignore`).
2. Em vercel.com: Add New > Project > importe o repositório (Framework: Vite).
3. Em Environment Variables, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e faça o Deploy.
4. No Supabase: Authentication > URL Configuration > coloque o endereço da Vercel em Site URL.

A chave anon é pública por desenho; quem protege os dados são as regras RLS do `schema.sql`. Nunca use a chave `service_role` no front.

## Fórmulas
- Gastos adicionais = soma das saídas do extrato do mês
- Total de gasto = compromissos + gastos adicionais
- Saldo final = salários - total de gasto
- A gastar = teto - gastos adicionais
