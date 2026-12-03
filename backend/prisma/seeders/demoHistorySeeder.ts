import { PrismaClient } from '@prisma/client';
import { buildSeedUuid } from './seedHelpers';

type AttemptPlan = {
  simulationIndex: number;
  percentage: number;
  daysAgo: number;
  mode: 'PRACTICE' | 'EXAM';
};

const STUDENT_EMAILS = [
  'ana@aprovaai.com',
  'bruno@aprovaai.com',
  'carla@aprovaai.com',
  'diego@aprovaai.com',
  'elisa@aprovaai.com',
];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateDaysAgo(days: number, hour = 20, minute = 15) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function starsFor(percentage: number, passingPercentage: number) {
  const top = Math.max(90, passingPercentage);
  if (percentage >= top) return 3;
  if (percentage >= passingPercentage) return 2;
  if (percentage >= Math.max(0, passingPercentage - 20)) return 1;
  return 0;
}

function xpMultiplier(stars: number) {
  if (stars === 3) return 1;
  if (stars === 2) return 0.5;
  if (stars === 1) return 0.2;
  return 0;
}

export async function seedDemoHistory(prisma: PrismaClient) {
  const demo = await prisma.user.findUnique({
    where: { email: 'demo@aprovaai.com' },
  });

  if (!demo) {
    return;
  }

  await prisma.simulationAttempt.deleteMany({ where: { userId: demo.id } });
  await prisma.userActivity.deleteMany({ where: { userId: demo.id } });

  const simulations = await prisma.simulation.findMany({
    where: { status: 'PUBLISHED' },
    include: {
      topic: { include: { exam: true } },
      questions: {
        include: { options: true },
        orderBy: { order: 'asc' },
      },
    },
    orderBy: { order: 'asc' },
  });

  const enem = simulations.filter(
    (simulation) =>
      simulation.topic.exam.slug === 'enem' && simulation.questions.length > 0,
  );
  const aws = simulations.filter(
    (simulation) =>
      simulation.topic.exam.slug === 'aws-cpp' && simulation.questions.length > 0,
  );

  const plan: AttemptPlan[] = [
    { simulationIndex: 0, percentage: 50, daysAgo: 2, mode: 'PRACTICE' },
    { simulationIndex: 0, percentage: 80, daysAgo: 1, mode: 'PRACTICE' },
    { simulationIndex: 1, percentage: 90, daysAgo: 4, mode: 'EXAM' },
    { simulationIndex: 2, percentage: 70, daysAgo: 6, mode: 'PRACTICE' },
    { simulationIndex: 3, percentage: 60, daysAgo: 8, mode: 'PRACTICE' },
    { simulationIndex: 4, percentage: 100, daysAgo: 0, mode: 'EXAM' },
  ];

  const created: {
    simulationId: string;
    xpReward: number;
    stars: number;
    date: Date;
  }[] = [];

  for (const [index, step] of plan.entries()) {
    const simulation =
      step.simulationIndex < 4
        ? enem[step.simulationIndex]
        : aws[step.simulationIndex - 4];

    if (!simulation) {
      continue;
    }

    const totalQuestions = simulation.questions.length;
    const score = Math.max(
      0,
      Math.min(totalQuestions, Math.round((step.percentage / 100) * totalQuestions)),
    );
    const percentage = Number(((score / totalQuestions) * 100).toFixed(1));
    const stars = starsFor(percentage, simulation.passingPercentage);
    const date =
      step.daysAgo === 0 ? new Date() : dateDaysAgo(step.daysAgo);

    const attempt = await prisma.simulationAttempt.create({
      data: {
        id: buildSeedUuid(`simulation-attempt:demo-history:${index + 1}`),
        userId: demo.id,
        simulationId: simulation.id,
        status: 'COMPLETED',
        mode: step.mode,
        score,
        totalQuestions,
        percentage,
        passed: percentage >= simulation.passingPercentage,
        stars,
        timeSpent: totalQuestions * 28 + 20,
        createdAt: date,
        updatedAt: date,
      },
    });

    for (const [questionIndex, question] of simulation.questions.entries()) {
      const isCorrect = questionIndex < score;
      const option =
        question.options.find((item) => item.isCorrect === isCorrect) ??
        question.options[0];

      if (!option) {
        continue;
      }

      await prisma.attemptAnswer.create({
        data: {
          simulationAttemptId: attempt.id,
          questionId: question.id,
          selectedOptions: [option.id],
          isCorrect,
          timeSpent: 28,
        },
      });
    }

    created.push({
      simulationId: simulation.id,
      xpReward: simulation.xpReward,
      stars,
      date,
    });
  }

  const bySimulation = new Map<string, typeof created>();
  for (const item of created) {
    const group = bySimulation.get(item.simulationId) ?? [];
    group.push(item);
    bySimulation.set(item.simulationId, group);
  }

  let totalXp = 0;
  for (const group of bySimulation.values()) {
    group.sort((a, b) => a.date.getTime() - b.date.getTime());
    let bestMultiplier = 0;

    for (const item of group) {
      const multiplier = xpMultiplier(item.stars);
      totalXp += Math.max(0, multiplier - bestMultiplier) * item.xpReward;
      bestMultiplier = Math.max(bestMultiplier, multiplier);
    }
  }

  const streakCount = 6 + Math.floor(Math.random() * 5);
  const bestStreak = streakCount + Math.floor(Math.random() * 4);
  const lastActiveAt = new Date();

  await prisma.user.update({
    where: { id: demo.id },
    data: {
      xp: Math.round(totalXp),
      streakCount,
      bestStreak,
      lastActiveAt,
    },
  });

  const activityDates: Date[] = [];
  for (let offset = 0; offset < streakCount; offset++) {
    const date = new Date(lastActiveAt);
    date.setDate(date.getDate() - offset);
    activityDates.push(startOfDay(date));
  }

  await prisma.userActivity.createMany({
    data: activityDates.map((date) => ({ userId: demo.id, date })),
    skipDuplicates: true,
  });

  const students = await prisma.user.findMany({
    where: { email: { in: STUDENT_EMAILS } },
    select: { id: true, email: true },
  });

  for (const student of students) {
    await prisma.userActivity.deleteMany({ where: { userId: student.id } });

    const studentStreak = 1 + Math.floor(Math.random() * 6);
    const studentBest = studentStreak + Math.floor(Math.random() * 3);
    const daysSinceLastActivity = Math.floor(Math.random() * 2);
    const studentLastActiveAt =
      daysSinceLastActivity === 0
        ? new Date()
        : dateDaysAgo(1, 18, 30);

    await prisma.user.update({
      where: { id: student.id },
      data: {
        streakCount: studentStreak,
        bestStreak: studentBest,
        lastActiveAt: studentLastActiveAt,
      },
    });

    const dates: Date[] = [];
    for (let offset = 0; offset < studentStreak; offset++) {
      const date = new Date(studentLastActiveAt);
      date.setDate(date.getDate() - offset);
      dates.push(startOfDay(date));
    }

    await prisma.userActivity.createMany({
      data: dates.map((date) => ({ userId: student.id, date })),
      skipDuplicates: true,
    });
  }

  console.log(
    `Histórico demo: ${created.length} tentativas concluídas, ofensiva de ${streakCount} dias (recorde ${bestStreak}).`,
  );
}
