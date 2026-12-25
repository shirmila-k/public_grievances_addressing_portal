import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
} from '@/components/common';
import {
  EvidenceUploader,
  LocationPicker,
  ReportReviewStep,
  SubmissionSuccessView,
} from '@/components/reports';
import {
  ISSUE_CATEGORY_OPTIONS,
  reportIssueFormSchema,
  type ReportIssueFormValues,
} from '@/schemas';
import { getApiErrorMessage, getApiFieldErrors, reportService } from '@/services';
import type { CreatedReportSummary, SelectedEvidenceFile } from '@/types';
import { EMERGENCY_NOTICE, NON_GOV_DISCLAIMER, cn } from '@/utils';

type FormStep = 'edit' | 'review' | 'success';

const DESCRIPTION_MAX = 5000;
const NOTES_MAX = 1500;

export function ReportIssuePage() {
  const [step, setStep] = useState<FormStep>('edit');
  const [evidenceFiles, setEvidenceFiles] = useState<SelectedEvidenceFile[]>([]);
  const [reviewValues, setReviewValues] = useState<ReportIssueFormValues | null>(null);
  const [submissionResult, setSubmissionResult] = useState<CreatedReportSummary | null>(
    null,
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Track latest object URLs so we revoke them safely on unmount
  const evidenceRef = useRef<SelectedEvidenceFile[]>([]);
  useEffect(() => {
    evidenceRef.current = evidenceFiles;
  }, [evidenceFiles]);

  useEffect(() => {
    return () => {
      for (const item of evidenceRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<ReportIssueFormValues>({
    resolver: zodResolver(reportIssueFormSchema),
    mode: 'onBlur',
    defaultValues: {
      title: '',
      categoryCode: 'ROAD_INFRASTRUCTURE',
      description: '',
      locationText: '',
      latitude: undefined as unknown as number,
      longitude: undefined as unknown as number,
      socialMediaUrl: '',
      additionalNotes: '',
      confidentialityMode: 'NORMAL',
    },
  });

  const descriptionValue = watch('description') ?? '';
  const notesValue = watch('additionalNotes') ?? '';
  const locationTextValue = watch('locationText') ?? '';
  const latitudeValue = watch('latitude');
  const longitudeValue = watch('longitude');
  const confidentialityModeValue = watch('confidentialityMode');

  const handleAddFiles = (newFiles: SelectedEvidenceFile[]) => {
    setEvidenceFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (id: string) => {
    setEvidenceFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const clearAllFiles = () => {
    for (const item of evidenceFiles) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setEvidenceFiles([]);
  };

  const handleProceedToReview = (values: ReportIssueFormValues) => {
    setServerError(null);
    setReviewValues(values);
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSubmit = async () => {
    if (!reviewValues || isSubmitting) return;
    setServerError(null);
    setIsSubmitting(true);

    try {
      const result = await reportService.submitReport(
        reviewValues,
        evidenceFiles.map((item) => item.file),
      );
      clearAllFiles();
      setSubmissionResult(result);
      setStep('success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const fieldErrors = getApiFieldErrors(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in reviewValues) {
          setError(field as keyof ReportIssueFormValues, { message });
        }
      }
      setServerError(getApiErrorMessage(error));
      setStep('edit');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReportAnother = () => {
    clearAllFiles();
    reset();
    setReviewValues(null);
    setSubmissionResult(null);
    setServerError(null);
    setStep('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (step === 'success' && submissionResult) {
    return (
      <div className="space-y-6">
        <PageHeader
          badge={<Badge variant="green">Submitted</Badge>}
          title="Report an Issue"
          description="Your civic issue report has been securely recorded by CivicSignal."
        />
        <SubmissionSuccessView
          result={submissionResult}
          onReportAnother={handleReportAnother}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={
          <Badge variant="green" dot>
            {step === 'edit' ? 'Step 1 of 2 · Details' : 'Step 2 of 2 · Review'}
          </Badge>
        }
        title="Report an Issue"
        description="Submit a clear, factual description of a public civic issue along with approximate location details and optional private evidence."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-border-subtle bg-white px-4 py-3 text-xs leading-relaxed text-ink-secondary shadow-sm">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          {NON_GOV_DISCLAIMER} {EMERGENCY_NOTICE}
        </span>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      {step === 'review' && reviewValues ? (
        <ReportReviewStep
          values={reviewValues}
          evidenceFiles={evidenceFiles}
          isSubmitting={isSubmitting}
          onBack={() => setStep('edit')}
          onConfirmSubmit={() => void handleConfirmSubmit()}
        />
      ) : (
        <form
          onSubmit={handleSubmit(handleProceedToReview)}
          noValidate
          className="space-y-6"
        >
          {/* 1, 2, 3: Issue details */}
          <Card>
            <CardHeader>
              <CardTitle>Issue Details</CardTitle>
              <CardDescription>
                Focus on observable facts about the public issue. Do not name or accuse
                private individuals.
              </CardDescription>
            </CardHeader>

            <div className="space-y-4">
              <Input
                label="Issue title"
                placeholder="e.g., Overflowing garbage bin near North Park gate"
                maxLength={120}
                required
                error={errors.title?.message}
                {...register('title')}
              />

              <div>
                <label
                  htmlFor="issue-category"
                  className="mb-1.5 block text-sm font-medium text-ink-primary"
                >
                  Issue category <span className="text-red-700">*</span>
                </label>
                <select
                  id="issue-category"
                  aria-invalid={errors.categoryCode ? true : undefined}
                  className={cn(
                    'block h-10 w-full rounded-lg border bg-white px-3.5 text-sm text-ink-primary',
                    'focus:border-civic-700 focus:outline-none focus:ring-2 focus:ring-civic-600/30',
                    errors.categoryCode ? 'border-red-600' : 'border-border-strong',
                  )}
                  {...register('categoryCode')}
                >
                  {ISSUE_CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label} — {option.helper}
                    </option>
                  ))}
                </select>
                {errors.categoryCode && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {errors.categoryCode.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="issue-description"
                    className="text-sm font-medium text-ink-primary"
                  >
                    Issue description <span className="text-red-700">*</span>
                  </label>
                  <span className="text-xs text-ink-muted">
                    {descriptionValue.length}/{DESCRIPTION_MAX}
                  </span>
                </div>
                <textarea
                  id="issue-description"
                  rows={5}
                  maxLength={DESCRIPTION_MAX}
                  placeholder="Describe what you observed, how long it has been occurring, and any public impact..."
                  aria-invalid={errors.description ? true : undefined}
                  className={cn(
                    'block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-ink-primary',
                    'placeholder:text-ink-muted focus:border-civic-700 focus:outline-none focus:ring-2 focus:ring-civic-600/30',
                    errors.description ? 'border-red-600' : 'border-border-strong',
                  )}
                  {...register('description')}
                />
                {errors.description && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* 4: Evidence upload */}
          <Card>
            <CardHeader>
              <CardTitle>Evidence Upload (Optional)</CardTitle>
              <CardDescription>
                Attach photos or short videos showing the issue condition. All files are
                stored privately.
              </CardDescription>
            </CardHeader>
            <EvidenceUploader
              files={evidenceFiles}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
            />
          </Card>

          {/* 5: Location */}
          <Card>
            <CardHeader>
              <CardTitle>Location Information</CardTitle>
              <CardDescription>
                Enter an area/landmark and place a pin on the map or use optional GPS
                capture.
              </CardDescription>
            </CardHeader>
            <LocationPicker
              locationText={locationTextValue}
              latitude={latitudeValue}
              longitude={longitudeValue}
              locationTextError={errors.locationText?.message}
              coordinatesError={errors.latitude?.message ?? errors.longitude?.message}
              onLocationTextChange={(value) =>
                setValue('locationText', value, { shouldValidate: true })
              }
              onCoordinatesChange={(lat, lng) => {
                setValue('latitude', lat, { shouldValidate: true });
                setValue('longitude', lng, { shouldValidate: true });
              }}
            />
          </Card>

          {/* 6: Additional information */}
          <Card>
            <CardHeader>
              <CardTitle>Additional Information (Optional)</CardTitle>
              <CardDescription>
                Optionally include a public social media post link (stored as reference
                only; never automatically fetched) or extra notes.
              </CardDescription>
            </CardHeader>
            <div className="space-y-4">
              <Input
                label="Public social media post URL"
                type="url"
                placeholder="https://example.com/public-post"
                helperText="Only http:// or https:// URLs are accepted."
                error={errors.socialMediaUrl?.message}
                {...register('socialMediaUrl')}
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="additional-notes"
                    className="text-sm font-medium text-ink-primary"
                  >
                    Additional notes
                  </label>
                  <span className="text-xs text-ink-muted">
                    {notesValue.length}/{NOTES_MAX}
                  </span>
                </div>
                <textarea
                  id="additional-notes"
                  rows={3}
                  maxLength={NOTES_MAX}
                  placeholder="Optional timing details, access cues, or context for reviewers..."
                  className={cn(
                    'block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-ink-primary',
                    'placeholder:text-ink-muted focus:border-civic-700 focus:outline-none focus:ring-2 focus:ring-civic-600/30',
                    errors.additionalNotes ? 'border-red-600' : 'border-border-strong',
                  )}
                  {...register('additionalNotes')}
                />
                {errors.additionalNotes && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {errors.additionalNotes.message}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* 7: Confidentiality preference */}
          <Card>
            <CardHeader>
              <CardTitle>Confidentiality Preference</CardTitle>
              <CardDescription>
                Choose how your identity preference is flagged for authorized reviewers.
              </CardDescription>
            </CardHeader>

            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
                  confidentialityModeValue === 'NORMAL'
                    ? 'border-civic-600 bg-civic-50/70'
                    : 'border-border-subtle bg-white hover:bg-canvas',
                )}
              >
                <input
                  type="radio"
                  value="NORMAL"
                  className="mt-1 h-4 w-4 text-civic-700 focus:ring-civic-600"
                  {...register('confidentialityMode')}
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                    <ShieldCheck className="h-4 w-4 text-civic-700" aria-hidden="true" />
                    Normal reporting
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Standard handling. Contact details remain hidden from public views and
                    ordinary reviewers.
                  </p>
                </div>
              </label>

              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
                  confidentialityModeValue === 'CONFIDENTIAL'
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-border-subtle bg-white hover:bg-canvas',
                )}
              >
                <input
                  type="radio"
                  value="CONFIDENTIAL"
                  className="mt-1 h-4 w-4 text-amber-600 focus:ring-amber-500"
                  {...register('confidentialityMode')}
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                    <Lock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                    Request confidential handling
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Flags this report for extra-restricted identity access. Follow-up is
                    limited to your private account.
                  </p>
                </div>
              </label>
            </div>

            <p className="mt-4 rounded-xl bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
              <strong>Important privacy note:</strong> Requesting confidential handling
              does <strong>not</strong> make a report completely anonymous. Because you
              are signed in, account records and standard network/security metadata still
              exist on the server.
            </p>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Review Report
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
