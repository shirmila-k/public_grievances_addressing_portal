import { AlertTriangle, EyeOff, FileLock2, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from '@/components/common';
import { EMERGENCY_NOTICE, NON_GOV_DISCLAIMER } from '@/utils';

const principles = [
  {
    icon: EyeOff,
    title: 'Separated identity & contact details',
    description:
      'Optional contact details are designed to be stored separately from general case descriptions and never shown on public pages.',
  },
  {
    icon: FileLock2,
    title: 'Private evidence handling',
    description:
      'Uploaded photos and videos will be stored in private storage and never served through public, guessable URLs.',
  },
  {
    icon: ShieldCheck,
    title: 'No facial recognition or public accusations',
    description:
      'CivicSignal focuses on civic issues and public infrastructure. It does not automatically identify, label, or accuse individuals.',
  },
  {
    icon: AlertTriangle,
    title: 'Prototype & emergency limits',
    description: `${NON_GOV_DISCLAIMER} ${EMERGENCY_NOTICE}`,
  },
];

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        badge={<Badge variant="green">Privacy & Safety</Badge>}
        title="Privacy by Design"
        description="A clear summary of how CivicSignal aims to handle citizen information, evidence, and platform boundaries."
      />

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {principles.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title}>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-civic-50 text-civic-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <CardHeader className="mb-1.5">
                <CardTitle>{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{item.description}</CardDescription>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
