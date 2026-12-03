# Guia de Seeders (População de Banco)

No desenvolvimento de software, *Seeders* (Semeadores) são scripts responsáveis por preencher o banco de dados com dados iniciais. Eles são fundamentais para não começarmos a desenvolver e testar o frontend com telas vazias.

## O que temos no AprovaAI?

Os seeders estão localizados na pasta `backend/prisma/seeders/` e são divididos em arquivos específicos para facilitar a manutenção:

1. **`adminSeeder.ts`**: garante que sempre exista um usuário Administrador principal (`admin@aprovaai.com` / `admin123`) para que possamos logar e gerenciar a plataforma assim que ela subir.
2. **`userSeeder.ts`**: cria os estudantes fictícios (`demo@aprovaai.com`, `ana@aprovaai.com`, `bruno@aprovaai.com`, `carla@aprovaai.com`, `diego@aprovaai.com` e `elisa@aprovaai.com`), todos com a senha `demo123` e valores variados de XP para o Ranking Global.
3. **`contentSeeder.ts`**: limpa os exames anteriores e popula o banco com dois exames:
   - **AWS Cloud Practitioner**: 1 exame, 2 tópicos, 6 simulados e 60 questões;
   - **ENEM**: 1 exame, 5 tópicos, 10 simulados e 100 questões.
   As questões do ENEM criadas pelo seeder são **sintéticas**, apenas para a trilha funcionar. Questões reais são importadas pelo administrador na geração assistida (aba ENEM, via enem.dev).
4. **`demoHistorySeeder.ts`**: cria o histórico do usuário demo:
   - 6 simulados concluídos (4 de ENEM e 2 de AWS), com respostas, notas, estrelas e datas espalhadas nos últimos dias;
   - XP calculado pela mesma regra incremental de estrelas usada pela aplicação;
   - ofensiva aleatória de 6 a 10 dias, recorde e última atividade **hoje**;
   - atividades diárias para o dashboard;
   - também sorteia ofensivas e atividades para os demais estudantes, para o ranking não ficar vazio.
5. **`seedHelpers.ts`**: utilitários compartilhados, como UUID determinístico, construção de questões e alternativas.

## Como Executar

O projeto **não usa migrations versionadas**; o schema é aplicado com `prisma db push`.

Para recriar o banco do zero:

```bash
cd backend
pnpm prisma db push --force-reset
pnpm db:seed
```

Se o schema já existe e você só quer repopular:

```bash
cd backend
pnpm db:seed
```

O seed limpa os exames anteriores (e, por cascata, tentativas e respostas) e recria conteúdo, usuários e histórico demo. A ofensiva do demo é sorteada novamente a cada execução.

### Usuários Criados pelo Seeder

**Administrador:**
- Email: `admin@aprovaai.com`
- Senha: `admin123`

**Usuários Estudantes (Ranking):**
- Emails: `demo@aprovaai.com`, `ana@aprovaai.com`, `bruno@aprovaai.com`, `carla@aprovaai.com`, `diego@aprovaai.com`, `elisa@aprovaai.com`
- Senha: `demo123`

## Observações

- O seed **não** cria questões reais do ENEM; ele cria questões sintéticas para a trilha funcionar. Para importar questões reais, use o modal de geração do administrador (aba ENEM).
- Reexecutar o seed apaga o histórico anterior do demo e recria as 6 tentativas, o XP e a ofensiva.
- O comando `pnpm prisma db push --force-reset` é destrutivo: use apenas em ambiente local ou de demonstração.
