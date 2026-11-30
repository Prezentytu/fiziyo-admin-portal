'use client';

import * as React from 'react';
import { useState, useCallback } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { UserPlus, CheckCircle2, Send, UserPlus2, X, Sparkles } from 'lucide-react';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { UnifiedPatientInput, type CreatePatientOutcome, type PatientFormValues } from './UnifiedPatientInput';
import { AssignmentWizard } from '@/features/assignment/AssignmentWizard';
import { CREATE_SHADOW_PATIENT_MUTATION } from '@/graphql/mutations/users.mutations';
import { CREATE_CLOSE_ONE_PATIENT_MUTATION } from '@/graphql/mutations/closeOnes.mutations';
import type { CreateCloseOnePatientData, CreateCloseOnePatientVariables } from '@/graphql/types/user.types';
import { useMeFeature } from '@/hooks/useMeFeature';
import { CloseOnePatientForm, type CloseOnePatientOutcome, type CloseOnePatientValues } from './CloseOnePatientForm';
import {
  BIRTH_YEAR_MONTH_INVALID,
  CLOSE_ONES_PROFILES_FEATURE_FLAG,
  closeOnesErrorMessage,
} from './utils/closeOnes';
import { formatPatientPhone, patientCreateRefetchQueries } from './utils/shadowPatient';
import { PATIENT_INVITE_REQUIRED, getGraphQLErrorCode, getGraphQLErrorMessage } from './utils/patientConsent';
import { patientUnderOtherTherapistMessage } from './utils/patientCareAccess';
import { cn } from '@/lib/utils';
import { getAvatarGradient, getInitials } from '@/utils/textUtils';
import type { Patient } from '@/features/assignment/types';

interface CreatedPatient {
  id: string;
  fullname: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  /** SPEC-067: profile on a close person's account, waiting for the owner's consent. */
  awaitingAccountOwner?: boolean;
}

interface PatientDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly organizationId: string;
  readonly therapistId: string;
  readonly clinicId?: string;
  readonly onSuccess?: () => void;
  readonly embeddedMode?: 'default' | 'assignment';
  readonly onPatientCreated?: (patient: Patient) => void;
}

export function PatientDialog({
  open,
  onOpenChange,
  organizationId,
  therapistId,
  clinicId,
  onSuccess,
  embeddedMode = 'default',
  onPatientCreated,
}: PatientDialogProps) {
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [formIsDirty, setFormIsDirty] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<CreatedPatient | null>(null);
  const [showAssignWizard, setShowAssignWizard] = useState(false);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const closeOnesProfilesEnabled = useMeFeature(CLOSE_ONES_PROFILES_FEATURE_FLAG);
  const [onCloseOneAccount, setOnCloseOneAccount] = useState(false);
  // Switching forms unmounts the current one, so typed data needs a confirmation first.
  const [pendingCloseOneSwitch, setPendingCloseOneSwitch] = useState<boolean | null>(null);
  const switchCloseOneMode = useCallback((checked: boolean) => {
    setOnCloseOneAccount(checked);
    setFormIsDirty(false);
    setPendingCloseOneSwitch(null);
  }, []);
  const isCloseOneMode = closeOnesProfilesEnabled && onCloseOneAccount;

  const handleCloseAttempt = useCallback(() => {
    if (formIsDirty && !createdPatient) {
      setShowCloseConfirm(true);
    } else {
      setCreatedPatient(null);
      setShowSuccessAnimation(false);
      onOpenChange(false);
    }
  }, [formIsDirty, createdPatient, onOpenChange]);

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false);
    setFormIsDirty(false);
    setCreatedPatient(null);
    setShowSuccessAnimation(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleClose = useCallback(() => {
    setCreatedPatient(null);
    setFormIsDirty(false);
    setShowSuccessAnimation(false);
    onOpenChange(false);
    onSuccess?.();
  }, [onOpenChange, onSuccess]);

  const handleAddAnother = useCallback(() => {
    setOnCloseOneAccount(false);
    setCreatedPatient(null);
    setFormIsDirty(false);
    setShowSuccessAnimation(false);
  }, []);

  const handleAssignSet = useCallback(() => {
    setShowAssignWizard(true);
  }, []);

  // Reset state when dialog closes
  React.useEffect(() => {
    if (!open) {
      setOnCloseOneAccount(false);
      setFormIsDirty(false);
      setCreatedPatient(null);
      setShowSuccessAnimation(false);
    }
  }, [open]);

  const shouldRefetchAfterCreate = embeddedMode !== 'assignment';

  // Create shadow patient - creates user + adds to organization + assigns to therapist in one step
  const [createPatient, { loading }] = useMutation(CREATE_SHADOW_PATIENT_MUTATION, {
    refetchQueries: shouldRefetchAfterCreate ? patientCreateRefetchQueries(organizationId, therapistId) : [],
  });

  const [createCloseOnePatient, { loading: closeOneLoading }] = useMutation<
    CreateCloseOnePatientData,
    CreateCloseOnePatientVariables
  >(CREATE_CLOSE_ONE_PATIENT_MUTATION, {
    refetchQueries: shouldRefetchAfterCreate ? patientCreateRefetchQueries(organizationId, therapistId) : [],
  });

  const handleCreateCloseOnePatient = async (values: CloseOnePatientValues): Promise<CloseOnePatientOutcome> => {
    try {
      const result = await createCloseOnePatient({
        variables: {
          firstName: values.firstName,
          lastName: values.lastName,
          organizationId,
          clinicId: clinicId || null,
          contextLabel: null,
          accountOwnerEmail: values.accountOwnerEmail,
          birthYearMonth: values.birthYearMonth,
        },
      });
      const patient = result.data?.createShadowPatient;
      if (!patient) throw new Error('Nie udało się utworzyć pacjenta');
      const fullname = patient.fullname || `${values.firstName} ${values.lastName}`;

      if (embeddedMode === 'assignment') {
        onPatientCreated?.({ id: patient.id, name: fullname, isShadowUser: true });
        setCreatedPatient(null);
        setFormIsDirty(false);
        setShowSuccessAnimation(false);
        onOpenChange(false);
        onSuccess?.();
        toast.success('Pacjent dodany, czeka na zgodę właściciela konta');
        return { status: 'created' };
      }

      setShowSuccessAnimation(true);
      setCreatedPatient({
        id: patient.id,
        fullname,
        firstName: values.firstName,
        lastName: values.lastName,
        awaitingAccountOwner: !patient.accountOwnerAcceptedAt,
      });
      setFormIsDirty(false);
      return { status: 'created' };
    } catch (error) {
      const message = closeOnesErrorMessage(error);
      if (message && getGraphQLErrorCode(error) === BIRTH_YEAR_MONTH_INVALID) {
        return { status: 'birth-invalid', message };
      }
      const refusal = message ?? patientUnderOtherTherapistMessage(error);
      if (!refusal) console.error('Błąd podczas dodawania pacjenta na koncie bliskiej osoby:', error);
      toast.error(refusal ?? getGraphQLErrorMessage(error, 'Nie udało się dodać pacjenta'));
      return { status: 'failed' };
    }
  };

  // Handler for new patient creation (from SmartPatientLookup form mode)
  const handleCreateNewPatient = async (values: PatientFormValues): Promise<CreatePatientOutcome> => {
    try {
      // Format phone with +48 prefix if provided (backend expects full number)
      // Phone może być puste jeśli podano email - wysyłamy null zamiast ''
      const formattedPhone = formatPatientPhone(values.phone);

      const result = await createPatient({
        variables: {
          firstName: values.firstName,
          lastName: values.lastName,
          phone: formattedPhone,
          email: values.email || null,
          organizationId,
          clinicId: clinicId || null,
          contextLabel: values.contextLabel || null,
          // contextType używa wartości domyślnej PRIMARY z mutacji GraphQL
          // sendActivationSms używa wartości domyślnej false z mutacji GraphQL
        },
      });

      const patient = (result.data as { createShadowPatient?: { id: string; fullname?: string; email?: string } })
        ?.createShadowPatient;

      if (!patient) {
        throw new Error('Nie udało się utworzyć pacjenta');
      }

      if (embeddedMode === 'assignment') {
        onPatientCreated?.({
          id: patient.id,
          name: patient.fullname || `${values.firstName} ${values.lastName}`,
          email: patient.email,
          isShadowUser: true,
        });
        setCreatedPatient(null);
        setFormIsDirty(false);
        setShowSuccessAnimation(false);
        onOpenChange(false);
        onSuccess?.();
        toast.success('Pacjent został dodany');
        return { status: 'created' };
      }

      // Trigger success animation
      setShowSuccessAnimation(true);

      setCreatedPatient({
        id: patient.id,
        fullname: patient.fullname || `${values.firstName} ${values.lastName}`,
        email: patient.email,
        firstName: values.firstName,
        lastName: values.lastName,
      });
      setFormIsDirty(false);
      toast.success('Pacjent został dodany');
      return { status: 'created' };
    } catch (error) {
      if (getGraphQLErrorCode(error) === PATIENT_INVITE_REQUIRED) {
        return { status: 'invite-required', message: getGraphQLErrorMessage(error, '') };
      }
      const refusal = patientUnderOtherTherapistMessage(error);
      if (refusal) {
        return { status: 'other-therapist', message: refusal };
      }
      console.error('Błąd podczas dodawania pacjenta:', error);
      toast.error(getGraphQLErrorMessage(error, 'Nie udało się dodać pacjenta'));
      return { status: 'failed' };
    }
  };

  // Handler for SmartPatientLookup success (existing or new patient)
  const handleLookupSuccess = useCallback(
    (patient: { id: string; fullname: string; email?: string; firstName?: string; lastName?: string }) => {
      if (patient.id) {
        if (embeddedMode === 'assignment') {
          onPatientCreated?.({
            id: patient.id,
            name: patient.fullname,
            email: patient.email,
            isShadowUser: true,
          });
          setCreatedPatient(null);
          setFormIsDirty(false);
          setShowSuccessAnimation(false);
          onOpenChange(false);
          onSuccess?.();
          return;
        }
        // Existing patient was added via SmartPatientLookup
        setShowSuccessAnimation(true);
        setCreatedPatient({
          id: patient.id,
          fullname: patient.fullname,
          email: patient.email,
          firstName: patient.firstName,
          lastName: patient.lastName,
        });
        setFormIsDirty(false);
      }
      // Note: If id is empty, SmartPatientLookup's PatientForm will handle submission
      // through onSubmit prop which we'll wire to handleCreateNewPatient
    },
    [embeddedMode, onOpenChange, onPatientCreated, onSuccess]
  );

  // Convert created patient to AssignmentWizard format
  const wizardPatient: Patient | undefined = createdPatient
    ? {
        id: createdPatient.id,
        name: createdPatient.fullname,
        email: createdPatient.email,
        isShadowUser: true,
      }
    : undefined;

  // Get initials and gradient for success state
  const successInitials = createdPatient ? getInitials(createdPatient.firstName, createdPatient.lastName) : '?';
  const successGradient = createdPatient
    ? getAvatarGradient(createdPatient.firstName, createdPatient.lastName)
    : 'linear-gradient(135deg, #5bb89a, #449b80)';

  return (
    <>
      <Dialog open={open} onOpenChange={() => handleCloseAttempt()}>
        <DialogContent
          className="p-0 gap-0 overflow-hidden max-w-[95vw] sm:max-w-xl"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            handleCloseAttempt();
          }}
          data-testid="patient-dialog"
        >
          {createdPatient ? (
            // Success State - Animated
            <div
              className={cn('p-8 text-center', showSuccessAnimation && 'animate-in fade-in zoom-in-95 duration-300')}
            >
              {/* Success Avatar - Larger with animation */}
              <div className="flex justify-center mb-6">
                <div className="relative">
                  {/* Glow effect */}
                  <div
                    className={cn(
                      'absolute inset-0 rounded-full blur-xl opacity-50 transition-opacity duration-500',
                      showSuccessAnimation && 'animate-pulse'
                    )}
                    style={{ background: successGradient }}
                  />
                  {/* Avatar */}
                  <div
                    className={cn(
                      'relative flex items-center justify-center rounded-full text-white font-bold text-3xl',
                      'w-28 h-28 shadow-2xl ring-4 ring-primary/20',
                      'transition-all duration-500',
                      showSuccessAnimation && 'animate-in zoom-in-50 duration-500'
                    )}
                    style={{ background: successGradient }}
                  >
                    {successInitials}
                  </div>
                  {/* Checkmark badge */}
                  <div
                    className={cn(
                      'absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full',
                      'bg-tint-fill text-on-tint shadow-lg ring-4 ring-background',
                      'transition-all duration-300 delay-200',
                      showSuccessAnimation && 'animate-in zoom-in-50 duration-300'
                    )}
                  >
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                </div>
              </div>

              {/* Success Text */}
              <div
                className={cn(
                  'space-y-1 mb-6',
                  showSuccessAnimation && 'animate-in fade-in slide-in-from-bottom-2 duration-300 delay-150'
                )}
              >
                <h2 className="text-xl font-bold text-foreground flex items-center justify-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  Pacjent dodany!
                </h2>
                <p className="text-lg text-muted-foreground">{createdPatient.fullname}</p>
                {createdPatient.awaitingAccountOwner && (
                  <p
                    className="mx-auto max-w-sm pt-2 text-sm text-muted-foreground"
                    data-testid="patient-dialog-awaiting-owner-note"
                  >
                    Czeka na zgodę właściciela konta. Dostanie pytanie w aplikacji FiziYo; plan możesz przypisać już
                    teraz.
                  </p>
                )}
              </div>

              {/* Next Steps */}

              {/* Action Buttons */}
              <div
                className={cn(
                  'flex flex-col gap-3',
                  showSuccessAnimation && 'animate-in fade-in slide-in-from-bottom-3 duration-300 delay-300'
                )}
              >
                {/* Primary Action - Assign Set */}
                {embeddedMode !== 'assignment' && (
                  <Button
                    onClick={handleAssignSet}
                    className="w-full h-12 text-base gap-2 bg-linear-to-r from-primary to-primary-dark shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-200"
                    data-testid="patient-dialog-assign-btn"
                  >
                    <Send className="h-5 w-5" />
                    Personalizuj i przypisz
                  </Button>
                )}

                {/* Secondary Action - Add Another */}
                <Button
                  variant="outline"
                  onClick={handleAddAnother}
                  className="w-full h-11 gap-2 hover:bg-surface-light transition-all duration-200"
                  data-testid="patient-dialog-add-another-btn"
                >
                  <UserPlus2 className="h-4 w-4" />
                  Dodaj kolejnego pacjenta
                </Button>

                {/* Tertiary Action - Close */}
                <Button
                  variant="ghost"
                  onClick={handleClose}
                  className="w-full gap-2 text-muted-foreground hover:text-foreground transition-all duration-200"
                  data-testid="patient-dialog-close-btn"
                >
                  <X className="h-4 w-4" />
                  Zamknij
                </Button>
              </div>
            </div>
          ) : (
            // Smart Patient Lookup State
            <>
              <DialogHeader className="px-8 py-6 border-b border-border shrink-0 bg-linear-to-r from-surface to-surface-light/50">
                <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-tint-fill">
                    <UserPlus className="h-6 w-6 text-on-tint" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-xl font-bold" data-testid="patient-dialog-title">
                      Nowy pacjent
                    </DialogTitle>
                    <DialogDescription className="text-sm">
                      {isCloseOneMode
                        ? 'Pacjent bez własnego telefonu ćwiczy na koncie bliskiej osoby'
                        : 'Podaj email lub telefon, aby znaleźć lub dodać pacjenta'}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="p-8 space-y-6">
                {closeOnesProfilesEnabled && (
                  <label
                    htmlFor="patient-close-one-toggle"
                    className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border/60 bg-surface-light p-4"
                  >
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-foreground">Pacjent ćwiczy na koncie bliskiej osoby</span>
                      <span className="text-xs text-muted-foreground">
                        Dziecko, starszy rodzic albo partner bez własnego telefonu
                      </span>
                    </span>
                    <Switch
                      id="patient-close-one-toggle"
                      checked={onCloseOneAccount}
                      onCheckedChange={(checked) => {
                        if (formIsDirty) {
                          setPendingCloseOneSwitch(checked);
                          return;
                        }
                        switchCloseOneMode(checked);
                      }}
                      data-testid="patient-close-one-toggle"
                    />
                  </label>
                )}
                {isCloseOneMode ? (
                  <CloseOnePatientForm
                    onSubmit={handleCreateCloseOnePatient}
                    onCancel={handleCloseAttempt}
                    isLoading={closeOneLoading}
                    onDirtyChange={setFormIsDirty}
                  />
                ) : (
                  <UnifiedPatientInput
                    organizationId={organizationId}
                    therapistId={therapistId}
                    clinicId={clinicId}
                    onSuccess={handleLookupSuccess}
                    onCreateNewPatient={handleCreateNewPatient}
                    onCancel={handleCloseAttempt}
                    isLoading={loading}
                    onDirtyChange={setFormIsDirty}
                  />
                )}
              </div>
            </>
          )}
        </DialogContent>

        <ConfirmDialog
          open={showCloseConfirm}
          onOpenChange={setShowCloseConfirm}
          title="Porzucić zmiany?"
          description="Masz niezapisane zmiany. Czy na pewno chcesz zamknąć bez zapisywania?"
          confirmText="Tak, zamknij"
          cancelText="Kontynuuj edycję"
          variant="destructive"
          onConfirm={handleConfirmClose}
        />
        <ConfirmDialog
          open={pendingCloseOneSwitch !== null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setPendingCloseOneSwitch(null);
          }}
          title="Porzucić wpisane dane?"
          description="Zmiana rodzaju pacjenta czyści formularz. Wpisanych danych nie da się przywrócić."
          confirmText="Tak, zmień"
          cancelText="Kontynuuj edycję"
          variant="destructive"
          onConfirm={() => {
            if (pendingCloseOneSwitch !== null) switchCloseOneMode(pendingCloseOneSwitch);
          }}
        />
      </Dialog>

      {/* Assignment Wizard */}
      {embeddedMode !== 'assignment' && wizardPatient && (
        <AssignmentWizard
          open={showAssignWizard}
          onOpenChange={(isOpen) => {
            setShowAssignWizard(isOpen);
            // Don't close PatientDialog when wizard closes - AssignmentSuccessDialog needs to show first
            // User can close PatientDialog after interacting with QR code
          }}
          mode="from-patient"
          preselectedPatient={wizardPatient}
          organizationId={organizationId}
          therapistId={therapistId}
          onSuccess={() => {
            // Don't close immediately - let user see QR code in AssignmentSuccessDialog first
            // PatientDialog can be closed via X button or by clicking outside
          }}
        />
      )}
    </>
  );
}
