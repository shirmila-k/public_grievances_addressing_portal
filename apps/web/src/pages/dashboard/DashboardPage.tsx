import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  FilePlus2,
  FolderKanban,
  Layers,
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
  Input,
  Loading,
  Modal,
  PageHeader,
} from '@/components/common';
import { useAuth, useDisclosure } from '@/hooks';
import { ROUTES } from '@/utils';

const quickModules = [
  {
    title: 'Report an Issue',
    description: 'Submit civic problems with location details and private evidence.',
    to: ROUTES.reportIssue,
    icon: FilePlus2,
    status: 'Upcoming',
  },
  {
    title: 'My Complaints',
    description: 'View only complaints submitted by your citizen account.',
    to: ROUTES.complaints,
    icon: FolderKanban,
    status: 'Upcoming',
  },
  {
    title: 'Track Complaint',
    description: 'Check status updates through a protected tracking reference.',
    to: ROUTES.trackComplaint,
    icon: SearchCheck,
    status: 'Upcoming',
  },
  {
    title: 'Notifications',
    description: 'Review status changes and requests for clarification.',
    to: ROUTES.notifications,
    icon: Bell,
    status: 'Upcoming',
  },
];

export function DashboardPage() {
  const { user } = useAuth();
  const previewModal = useDisclosure(false);
  const [sampleText, setSampleText] = useState('');

  return (
    <div className="space-y-8">
      <PageHeader
        badge={
          <Badge variant="green" dot>
            Authenticated Workspace · Phase 2
          </Badge>
        }
        title={user ? `Welcome, ${user.displayName}` : 'Citizen Dashboard'}
        description="Your account session is active and protected. Complaint submission and tracking modules will connect in the next phases."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Layers className="h-4 w-4" />}
            onClick={previewModal.open}
          >
            Preview Modal
          </Button>
        }
      />

      {/* Module navigation cards */}
      <section aria-labelledby="modules-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="modules-heading" className="text-lg font-semibold text-ink-primary">
            Citizen Modules
          </h2>
          <span className="text-xs font-medium text-ink-muted">Developer A Scope</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.to} to={mod.to} className="group block rounded-2xl">
                <Card interactive className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-civic-50 text-civic-700 transition-colors group-hover:bg-civic-700 group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <Badge variant="neutral">{mod.status}</Badge>
                  </div>
                  <CardHeader className="mt-4 mb-1">
                    <CardTitle className="group-hover:text-civic-800">
                      {mod.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{mod.description}</CardDescription>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Reusable UI component preview for verifying Phase 1 design system */}
      <section aria-labelledby="ui-kit-heading">
        <div className="mb-4">
          <h2 id="ui-kit-heading" className="text-lg font-semibold text-ink-primary">
            Design System Check
          </h2>
          <p className="text-sm text-ink-secondary">
            Interactive preview of the reusable components built in Phase 1.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Buttons & Badges</CardTitle>
              <CardDescription>
                Consistent green primary actions, neutral outlines, and status badges.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
                <Button isLoading>Loading</Button>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Badge variant="green" dot>
                  Active
                </Badge>
                <Badge variant="blue" dot>
                  In Review
                </Badge>
                <Badge variant="amber" dot>
                  Needs Info
                </Badge>
                <Badge variant="red" dot>
                  Restricted
                </Badge>
                <Badge variant="neutral">Draft</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Inputs & Loading State</CardTitle>
              <CardDescription>
                Accessible form controls with labels, helper text, and error states.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Example area landmark"
                placeholder="e.g., Near Central Park North Gate"
                helperText="Approximate location helps protect your privacy."
                value={sampleText}
                onChange={(event) => setSampleText(event.target.value)}
              />
              <Input
                label="Validation error example"
                placeholder="Enter reference code"
                error="Please enter a valid tracking reference."
                readOnly
                value=""
              />
              <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-4 py-3">
                <Loading size="sm" label="Loading component preview" />
                <ShieldCheck className="h-5 w-5 text-civic-700" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <Modal
        isOpen={previewModal.isOpen}
        onClose={previewModal.close}
        title="Reusable Modal Component"
        description="Press Escape, click outside, or use the buttons below to close."
        footer={
          <>
            <Button variant="outline" onClick={previewModal.close}>
              Cancel
            </Button>
            <Button onClick={previewModal.close}>Got it</Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-secondary">
          This accessible dialog uses semantic ARIA roles, locks background scrolling
          while open, and supports small, medium, and large sizes across mobile and
          desktop screens.
        </p>
      </Modal>
    </div>
  );
}
