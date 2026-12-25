import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SYNTHETIC_SEED_PASSWORD = process.env.SEED_STAFF_PASSWORD || 'DemoStaff!2026';

async function main() {
  console.info('Seeding CivicSignal synthetic development data...');

  const passwordHash = await bcrypt.hash(SYNTHETIC_SEED_PASSWORD, 12);
  const now = new Date();

  // 1. Seed canonical categories (docs/05_DATABASE_AND_API_DESIGN.md)
  const categorySeeds = [
    {
      code: 'ROAD_INFRASTRUCTURE',
      name: 'Road & Infrastructure',
      description: 'Damaged roads, potholes, broken sidewalks, and public road hazards.',
    },
    {
      code: 'WASTE_SANITATION',
      name: 'Waste & Sanitation',
      description: 'Overflowing bins, uncollected garbage, and public sanitation concerns.',
    },
    {
      code: 'DRAINAGE_WATER',
      name: 'Drainage & Water',
      description: 'Blocked drains, waterlogging, leaking public taps, and water supply issues.',
    },
    {
      code: 'STREETLIGHT_PUBLIC_FACILITY',
      name: 'Streetlights & Public Facilities',
      description: 'Non-functional streetlights, damaged parks, bus shelters, and civic amenities.',
    },
    {
      code: 'PUBLIC_HEALTH_ENVIRONMENT',
      name: 'Public Health & Environment',
      description: 'Conditions affecting community hygiene, air quality, or shared environment.',
    },
    {
      code: 'PUBLIC_SPACE_SAFETY',
      name: 'Public Space Safety',
      description: 'Unsafe lighting, obstructed walkways, or hazards in shared public areas.',
    },
    {
      code: 'OTHER',
      name: 'Other',
      description: 'Other public-interest civic issues not covered above.',
    },
  ];

  const categories = new Map<string, string>();
  for (const cat of categorySeeds) {
    const record = await prisma.category.upsert({
      where: { code: cat.code },
      update: { name: cat.name, description: cat.description },
      create: cat,
    });
    categories.set(cat.code, record.id);
  }

  // 2. Seed synthetic departments
  const roadsDept = await prisma.department.upsert({
    where: {
      name_jurisdictionCode: {
        name: 'Public Works & Roads',
        jurisdictionCode: 'ZONE-NORTH',
      },
    },
    update: {},
    create: {
      name: 'Public Works & Roads',
      jurisdictionCode: 'ZONE-NORTH',
      isActive: true,
    },
  });

  const sanitationDept = await prisma.department.upsert({
    where: {
      name_jurisdictionCode: {
        name: 'Sanitation & Waste Management',
        jurisdictionCode: 'ZONE-NORTH',
      },
    },
    update: {},
    create: {
      name: 'Sanitation & Waste Management',
      jurisdictionCode: 'ZONE-NORTH',
      isActive: true,
    },
  });

  // 3. Seed default category-to-department routing rules (idempotent check)
  const existingRuleCount = await prisma.routingRule.count();
  if (existingRuleCount === 0) {
    await prisma.routingRule.createMany({
      data: [
        {
          categoryId: categories.get('ROAD_INFRASTRUCTURE')!,
          departmentId: roadsDept.id,
          sortOrder: 1,
          isActive: true,
        },
        {
          categoryId: categories.get('WASTE_SANITATION')!,
          departmentId: sanitationDept.id,
          sortOrder: 1,
          isActive: true,
        },
        {
          categoryId: categories.get('DRAINAGE_WATER')!,
          departmentId: roadsDept.id,
          sortOrder: 1,
          isActive: true,
        },
      ],
    });
  }

  // 4. Seed synthetic staff users (dev/demo only — never real people)
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin.demo@civicsignal.local' },
    update: {},
    create: {
      displayName: 'Demo Platform Admin',
      email: 'admin.demo@civicsignal.local',
      passwordHash,
      privacyAcceptedAt: now,
      isActive: true,
    },
  });

  const moderatorUser = await prisma.user.upsert({
    where: { email: 'moderator.demo@civicsignal.local' },
    update: {},
    create: {
      displayName: 'Demo Moderator',
      email: 'moderator.demo@civicsignal.local',
      passwordHash,
      privacyAcceptedAt: now,
      isActive: true,
    },
  });

  const roadsReviewer = await prisma.user.upsert({
    where: { email: 'reviewer.roads@civicsignal.local' },
    update: {},
    create: {
      displayName: 'Demo Roads Reviewer',
      email: 'reviewer.roads@civicsignal.local',
      passwordHash,
      privacyAcceptedAt: now,
      isActive: true,
    },
  });

  const sanitationReviewer = await prisma.user.upsert({
    where: { email: 'reviewer.sanitation@civicsignal.local' },
    update: {},
    create: {
      displayName: 'Demo Sanitation Reviewer',
      email: 'reviewer.sanitation@civicsignal.local',
      passwordHash,
      privacyAcceptedAt: now,
      isActive: true,
    },
  });

  // Assign staff roles idempotently
  const ensureRole = async (
    userId: string,
    departmentId: string | null,
    role: 'REVIEWER' | 'MODERATOR' | 'ADMIN',
  ) => {
    const existing = await prisma.userDepartmentRole.findFirst({
      where: { userId, departmentId, role },
    });
    if (!existing) {
      await prisma.userDepartmentRole.create({
        data: { userId, departmentId, role },
      });
    }
  };

  await ensureRole(adminUser.id, null, 'ADMIN');
  await ensureRole(moderatorUser.id, null, 'MODERATOR');
  await ensureRole(roadsReviewer.id, roadsDept.id, 'REVIEWER');
  await ensureRole(sanitationReviewer.id, sanitationDept.id, 'REVIEWER');

  // 5. Seed fictional reports (zero real PII)
  await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1001' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1001',
      categoryId: categories.get('ROAD_INFRASTRUCTURE')!,
      title: 'Damaged streetlight near North Park footpath',
      description:
        'Synthetic demo report: two consecutive streetlights along the fictional park walkway are non-functional after dusk.',
      locationText: 'North Park Walkway, Sector A (fictional)',
      status: 'TRIAGE',
      priority: 'HIGH',
      assignedDepartmentId: roadsDept.id,
      moderationStatus: 'APPROVED',
    },
  });

  await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1002' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1002',
      categoryId: categories.get('WASTE_SANITATION')!,
      title: 'Overflowing community waste bin',
      description:
        'Synthetic demo report: waste bin near the fictional transit stop has remained full for two days.',
      locationText: 'Transit Stop West, Sector B (fictional)',
      status: 'UNDER_REVIEW',
      priority: 'NORMAL',
      assignedDepartmentId: sanitationDept.id,
      moderationStatus: 'PENDING',
      isFlagged: false,
    },
  });

  console.info('Seed completed successfully (synthetic demo records only).');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
