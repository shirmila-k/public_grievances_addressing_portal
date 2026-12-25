import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  EyeOff,
  FileLock2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from '@/components/common';
import { EMERGENCY_NOTICE, NON_GOV_DISCLAIMER, ROUTES } from '@/utils';

const collectedData = [
  {
    group: 'Citizen Account Information (stored separately)',
    why: 'Used only to authenticate your account, protect access to your reports, and send status updates you opt into.',
    items: [
      'Full name (display name)',
      'Email address',
      'Mobile number',
      'Password (stored strictly as a bcrypt hash — never plain text)',
      'Timestamp when you accepted this Privacy Notice',
    ],
  },
  {
    group: 'Complaint Information',
    why: 'Used to document and review the public civic issue itself without exposing who submitted it.',
    items: [
      'Generated non-sequential CivicSignal reference (e.g., CS-7K4P9Q2M)',
      'Issue title, category, description, and optional notes',
      'Location description and approximate coordinates',
      'Optional public social media reference URL (stored only, never fetched)',
      'Confidentiality preference and complaint status history',
    ],
  },
  {
    group: 'Technical & Security Metadata',
    why: 'Used to prevent abuse, rate-limit suspicious requests, and maintain secure sessions.',
    items: [
      'Hashed session & password-reset tokens (never raw tokens in the database)',
      'Security audit timestamps for confidentiality updates and sensitive access events',
      'Temporary operational metadata needed for rate limiting and reliability',
    ],
  },
];

const accessMatrix = [
  {
    viewer: 'Public visitors & other citizens',
    citizenIdentity: 'Never allowed',
    complaintDetails: 'No public feed of raw complaints',
    evidenceFiles: 'Never allowed',
  },
  {
    viewer: 'Your own citizen account',
    citizenIdentity: 'Your own profile only',
    complaintDetails: 'Only your own reports',
    evidenceFiles: 'Short-lived signed link (5 min)',
  },
  {
    viewer: 'Standard department reviewers',
    citizenIdentity: 'Restricted by default',
    complaintDetails: 'Case details & approximate location',
    evidenceFiles: 'Authorized, audited access only',
  },
  {
    viewer: 'Specially authorized privacy roles',
    citizenIdentity: 'Only with documented reason (logged)',
    complaintDetails: 'As required for follow-up',
    evidenceFiles: 'Authorized, audited access only',
  },
];

const confidentialitySteps = [
  'When submitting a report (or later from your account), you can select "Request confidential handling".',
  'Your preference is stored separately from general complaint fields in a restricted record.',
  'Standard complaint responses never include your name, email, mobile number, or internal account ID.',
  'Any sensitive access attempt to reporter identity is blocked unless the caller holds a specially authorized role and supplies a documented reason.',
  'Allowed and denied sensitive access attempts are recorded in an append-only audit log without storing passwords or unnecessary personal details.',
];

const limitations = [
  'CivicSignal never promises absolute anonymity. Because you sign in with an account, account records and standard server/network metadata still exist.',
  'CivicSignal does not use facial recognition, biometric identification, or automated systems to identify or accuse individuals.',
  NON_GOV_DISCLAIMER,
  EMERGENCY_NOTICE,
  'Uploaded evidence in development or demos should use synthetic/non-sensitive examples whenever possible. Avoid photographing faces, home interiors, or vehicle plates.',
];

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        badge={
          <Badge variant="green" dot>
            Privacy & Security
          </Badge>
        }
        title="How CivicSignal Protects Your Privacy"
        description="A transparent, plain-language explanation of what information is collected, how citizen identity and evidence are protected, and the real-world limits of this prototype."
        actions={
          <Link to={ROUTES.reportIssue}>
            <Button variant="secondary" size="sm">
              Report an Issue
            </Button>
          </Link>
        }
      />

      {/* What & Why */}
      <section aria-labelledby="collected-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-5 w-5 text-civic-700" aria-hidden="true" />
          <h2 id="collected-heading" className="text-xl font-bold text-ink-primary">
            1. What information is collected &amp; why
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {collectedData.map((section) => (
            <Card key={section.group} className="h-full">
              <CardHeader className="mb-2">
                <CardTitle className="text-base">{section.group}</CardTitle>
                <CardDescription>{section.why}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-secondary">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Who may access */}
      <section aria-labelledby="access-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-civic-700" aria-hidden="true" />
          <h2 id="access-heading" className="text-xl font-bold text-ink-primary">
            2. Who may access your information
          </h2>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th scope="col" className="px-5 py-3">
                    Role / Viewer
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Citizen Identity
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Complaint Details
                  </th>
                  <th scope="col" className="px-5 py-3">
                    Evidence Files
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {accessMatrix.map((row) => (
                  <tr key={row.viewer}>
                    <td className="px-5 py-3.5 font-medium text-ink-primary">
                      {row.viewer}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {row.citizenIdentity}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {row.complaintDetails}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {row.evidenceFiles}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Evidence protection + Confidential handling */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-civic-50 text-civic-700">
            <FileLock2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardHeader className="mb-2">
            <CardTitle>3. How evidence is stored</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <p>
              Uploaded images and videos are stored <strong>outside</strong> the database
              and public web folders under random UUID keys. Metadata and SHA-256 hashes
              are stored in PostgreSQL.
            </p>
            <p>
              Every upload is validated on the server by its{' '}
              <strong>actual file signature (magic bytes)</strong> and strict size limits
              (5 MB images, 25 MB videos).
            </p>
            <p>
              Authorized viewers receive short-lived signed access links (valid for 5
              minutes) served with <code className="text-xs">X-Content-Type-Options: nosniff</code>{' '}
              and private cache headers.
            </p>
          </CardContent>
        </Card>

        <Card>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardHeader className="mb-2">
            <CardTitle>4. What confidential handling means</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-ink-secondary">
              {confidentialitySteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      {/* Limitations */}
      <Card className="border-amber-200 bg-amber-50/60">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div className="space-y-2.5">
            <h2 className="text-lg font-bold text-amber-950">
              5. Platform limitations &amp; honest boundaries
            </h2>
            <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-amber-950/90">
              {limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      {/* No facial recognition summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="bg-civic-50/50 border-civic-200/80">
          <div className="flex items-start gap-3">
            <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">
                No automated accusations or facial recognition
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Reports describe observed public conditions. CivicSignal does not run
                facial recognition or automatically identify individuals.
              </p>
            </div>
          </div>
        </Card>
        <Card className="bg-civic-50/50 border-civic-200/80">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-civic-700" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">
                Safe logging &amp; backend enforcement
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Authorization checks run on the backend for every private route, and
                application logs automatically redact emails, phone numbers, passwords,
                and session tokens.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
