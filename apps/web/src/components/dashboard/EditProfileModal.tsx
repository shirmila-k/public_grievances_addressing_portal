import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button, Input, Modal } from '@/components/common';
import { updateProfileFormSchema, type UpdateProfileFormValues } from '@/schemas';
import { getApiErrorMessage, getApiFieldErrors } from '@/services';
import type { AuthUser } from '@/types';

export interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser;
  onSave: (values: UpdateProfileFormValues) => Promise<AuthUser>;
  onSavedSuccess: () => void;
}

export function EditProfileModal({
  isOpen,
  onClose,
  user,
  onSave,
  onSavedSuccess,
}: EditProfileModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileFormSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: user.displayName,
      mobileNumber: user.phone ?? '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      setServerError(null);
      reset({
        fullName: user.displayName,
        mobileNumber: user.phone ?? '',
      });
    }
  }, [isOpen, user.displayName, user.phone, reset]);

  const onSubmit = async (values: UpdateProfileFormValues) => {
    setServerError(null);
    try {
      await onSave(values);
      onSavedSuccess();
      onClose();
    } catch (error) {
      const fieldErrors = getApiFieldErrors(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field === 'fullName' || field === 'mobileNumber') {
          setError(field, { message });
        }
      }
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Profile"
      description="Update your display name and private mobile number."
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-profile-form"
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </>
      }
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form
        id="edit-profile-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-4"
      >
        <Input
          label="Full name"
          autoComplete="name"
          required
          disabled={isSubmitting}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="Email address"
          value={user.email}
          disabled
          helperText="Email cannot be changed here for account security."
        />

        <Input
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          required
          disabled={isSubmitting}
          error={errors.mobileNumber?.message}
          {...register('mobileNumber')}
        />
      </form>
    </Modal>
  );
}
