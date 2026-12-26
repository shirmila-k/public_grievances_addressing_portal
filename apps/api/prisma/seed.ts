import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const envSeedPassword = process.env.SEED_STAFF_PASSWORD?.trim();
if (process.env.NODE_ENV === 'production' && !envSeedPassword) {
  console.error('Refusing to seed in production without explicit SEED_STAFF_PASSWORD.');
  process.exit(1);
}
const SYNTHETIC_SEED_PASSWORD = envSeedPassword || 'DemoStaff!2026';

async function main() {
  console.info('Seeding CivicSignal synthetic demo data (fictional records only)...');

  const passwordHash = await bcrypt.hash(SYNTHETIC_SEED_PASSWORD, 12);
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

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

  // 2. Seed synthetic departments (separate assignments to demonstrate role isolation)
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

  // 3. Seed default category-to-department routing rules (idempotent)
  const routingSeeds = [
    { categoryCode: 'ROAD_INFRASTRUCTURE', departmentId: roadsDept.id, sortOrder: 1 },
    { categoryCode: 'STREETLIGHT_PUBLIC_FACILITY', departmentId: roadsDept.id, sortOrder: 1 },
    { categoryCode: 'WASTE_SANITATION', departmentId: sanitationDept.id, sortOrder: 1 },
    { categoryCode: 'DRAINAGE_WATER', departmentId: roadsDept.id, sortOrder: 1 },
  ];
  for (const r of routingSeeds) {
    const categoryId = categories.get(r.categoryCode)!;
    const exists = await prisma.routingRule.findFirst({
      where: { categoryId, departmentId: r.departmentId, jurisdictionCode: null },
    });
    if (!exists) {
      await prisma.routingRule.create({
        data: {
          categoryId,
          departmentId: r.departmentId,
          sortOrder: r.sortOrder,
          isActive: true,
        },
      });
    }
  }

  // 4. Seed fictional staff users (dev/demo only — never real personal information)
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

  // 5. Seed 4 fictional demo cases (zero real names, phones, faces, or plates)
  const wasteReport = await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1001' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1001',
      categoryId: categories.get('WASTE_SANITATION')!,
      title: 'Overflowing waste near fictional public park',
      description:
        'Synthetic demo report: waste bin near the fictional park north entrance has been overflowing for two days.',
      locationText: 'North Park Entrance, Sector A (fictional)',
      status: 'SUBMITTED',
      priority: 'NORMAL',
      assignedDepartmentId: sanitationDept.id,
      moderationStatus: 'APPROVED',
      createdAt: hoursAgo(6),
    },
  });

  const lightReport = await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1002' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1002',
      categoryId: categories.get('STREETLIGHT_PUBLIC_FACILITY')!,
      title: 'Damaged streetlight on fictional road',
      description:
        'Synthetic demo report: two streetlights along the fictional parkway remain unlit after dusk.',
      locationText: 'Maple Avenue, Sector B (fictional)',
      status: 'TRIAGE',
      priority: 'HIGH',
      assignedDepartmentId: roadsDept.id,
      assignedReviewerId: roadsReviewer.id,
      moderationStatus: 'APPROVED',
      createdAt: hoursAgo(20),
    },
  });

  const drainReport = await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1003' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1003',
      categoryId: categories.get('DRAINAGE_WATER')!,
      title: 'Blocked public drain after rainfall',
      description:
        'Synthetic demo report: stormwater drain near the fictional market crossing is blocked with debris and flagged for moderation check.',
      locationText: 'Market Crossing, Sector C (fictional)',
      status: 'UNDER_REVIEW',
      priority: 'HIGH',
      assignedDepartmentId: roadsDept.id,
      isFlagged: true,
      moderationStatus: 'PENDING',
      createdAt: hoursAgo(36),
    },
  });

  const tapReport = await prisma.report.upsert({
    where: { publicReference: 'CS-DEMO-1004' },
    update: {},
    create: {
      publicReference: 'CS-DEMO-1004',
      categoryId: categories.get('DRAINAGE_WATER')!,
      title: 'Broken public water tap',
      description:
        'Synthetic demo report: leaking public water tap beside the fictional community shelter.',
      locationText: 'Community Shelter Plaza, Sector D (fictional)',
      status: 'RESOLVED',
      priority: 'NORMAL',
      assignedDepartmentId: roadsDept.id,
      assignedReviewerId: roadsReviewer.id,
      moderationStatus: 'APPROVED',
      resolutionSummary:
        'Synthetic resolution: valve assembly replaced and leak verified stopped.',
      createdAt: hoursAgo(72),
    },
  });

  // Seed minimal synthetic timeline events if none exist for each report
  const ensureSubmittedEvent = async (
    reportId: string,
    createdAt: Date,
    extras?: Array<{
      eventType: 'STATUS_CHANGED' | 'ASSIGNED';
      fromStatus?: 'SUBMITTED' | 'TRIAGE' | 'UNDER_REVIEW' | 'ASSIGNED' | 'IN_PROGRESS';
      toStatus?: 'TRIAGE' | 'UNDER_REVIEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED';
      isPublic: boolean;
      note: string | null;
      actorUserId: string;
      createdAt: Date;
    }>,
  ) => {
    const count = await prisma.caseEvent.count({ where: { reportId } });
    if (count > 0) return;

    await prisma.caseEvent.create({
      data: {
        reportId,
        eventType: 'SUBMITTED',
        toStatus: 'SUBMITTED',
        isPublic: true,
        note: 'Report received by CivicSignal.',
        createdAt,
      },
    });
    if (extras && extras.length > 0) {
      await prisma.caseEvent.createMany({
        data: extras.map((e) => ({ reportId, ...e })),
      });
    }
  };

  await ensureSubmittedEvent(wasteReport.id, hoursAgo(6));
  await ensureSubmittedEvent(lightReport.id, hoursAgo(20), [
    {
      eventType: 'STATUS_CHANGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'TRIAGE',
      isPublic: true,
      note: 'Moved to initial triage.',
      actorUserId: roadsReviewer.id,
      createdAt: hoursAgo(18),
    },
  ]);
  await ensureSubmittedEvent(drainReport.id, hoursAgo(36), [
    {
      eventType: 'STATUS_CHANGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'UNDER_REVIEW',
      isPublic: true,
      note: 'Queued for department review and moderation check.',
      actorUserId: roadsReviewer.id,
      createdAt: hoursAgo(30),
    },
  ]);
  await ensureSubmittedEvent(tapReport.id, hoursAgo(72), [
    {
      eventType: 'STATUS_CHANGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'UNDER_REVIEW',
      isPublic: true,
      note: 'Initial review completed.',
      actorUserId: roadsReviewer.id,
      createdAt: hoursAgo(70),
    },
    {
      eventType: 'ASSIGNED',
      isPublic: false,
      note: 'Assigned to Public Works maintenance team.',
      actorUserId: adminUser.id,
      createdAt: hoursAgo(68),
    },
    {
      eventType: 'STATUS_CHANGED',
      fromStatus: 'IN_PROGRESS',
      toStatus: 'RESOLVED',
      isPublic: true,
      note: 'Synthetic resolution: valve assembly replaced and leak verified stopped.',
      actorUserId: roadsReviewer.id,
      createdAt: hoursAgo(24),
    },
  ]);

  console.info('Seed completed successfully (synthetic demo accounts and 4 fictional cases).');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
