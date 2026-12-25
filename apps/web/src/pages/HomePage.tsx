import { Link } from 'react-router-dom';
import {
  ArrowRight,
  EyeOff,
  FilePlus2,
  MapPin,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common';
import { EMERGENCY_NOTICE, NON_GOV_DISCLAIMER, ROUTES } from '@/utils';

const steps = [
  {
    icon: FilePlus2,
    title: '1. Describe the issue',
    description:
      'Report damaged roads, waste accumulation, water leaks, broken streetlights, or drainage issues with clear facts.',
  },
  {
    icon: MapPin,
    title: '2. Add approximate location',
    description:
      'Share area-level details and optional private evidence without publishing personal home addresses or bystanders.',
  },
  {
    icon: SearchCheck,
    title: '3. Track updates privately',
    description:
      'Follow progress through a protected reference without exposing your identity or contact details publicly.',
  },
];

const commitments = [
  {
    icon: EyeOff,
    title: 'No public exposure',
    description:
      'Complainant identities, contact details, and uploaded photos or videos are never displayed publicly.',
  },
  {
    icon: ShieldCheck,
    title: 'Human review & honesty',
    description:
      'CivicSignal is a reporting prototype. It does not accuse individuals, use facial recognition, or replace official channels.',
  },
];

export function HomePage() {
  return (
    <div className="bg-canvas">
      {/* Hero section */}
      <section className="border-b border-border-subtle bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <Badge variant="green" dot>
              Citizen Portal · Foundation Setup
            </Badge>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink-primary sm:text-5xl sm:leading-[1.15]">
              Report local public issues clearly and privately.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              CivicSignal helps residents document civic infrastructure and sanitation
              concerns while keeping personal contact information and supporting evidence
              protected by default.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={ROUTES.dashboard}>
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Open Citizen Workspace
                </Button>
              </Link>
              <Link to={ROUTES.privacy}>
                <Button variant="outline" size="lg">
                  Read Privacy Notice
                </Button>
              </Link>
            </div>
            <p className="mt-6 rounded-xl border border-border-subtle bg-canvas px-4 py-3 text-xs leading-relaxed text-ink-secondary">
              <strong className="font-semibold text-ink-primary">Notice:</strong>{' '}
              {NON_GOV_DISCLAIMER} {EMERGENCY_NOTICE}
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            How citizen reporting works
          </h2>
          <p className="mt-2 text-sm text-ink-secondary sm:text-base">
            Designed to be simple on mobile and desktop while minimizing unnecessary data
            collection.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.title} interactive>
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-civic-50 text-civic-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardHeader className="mb-2">
                  <CardTitle>{step.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{step.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Privacy commitments */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          {commitments.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="bg-civic-50/50 border-civic-200/80">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-civic-700 shadow-sm">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-ink-primary">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                      {item.description}
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
