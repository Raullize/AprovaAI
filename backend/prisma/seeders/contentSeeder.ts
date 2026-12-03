import { PrismaClient } from '@prisma/client';
import { seedAwsContent } from './awsContentSeeder';
import { seedEnemContent } from './enemContentSeeder';
import { seedDemoHistory } from './demoHistorySeeder';

const prisma = new PrismaClient();

export async function seedContent() {
  console.log('Limpando dados de exames anteriores...');
  await prisma.exam.deleteMany({});

  console.log('Populando dados de exames, topicos, niveis e questoes...');
  await seedAwsContent(prisma);
  await seedEnemContent(prisma);
  await seedDemoHistory(prisma);

  console.log(
    '✓ Seed finalizado: 2 exames, 7 topicos, 16 simulados, 160 questoes + historico demo (6 tentativas).',
  );
}
