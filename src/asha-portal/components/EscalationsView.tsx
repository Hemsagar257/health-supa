import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  X,
} from 'lucide-react';
import {
  EscalationRecord,
  EscalationStatus,
  PatientRecord,
  ScheduledVisit,
} from '../types/portal';
import { DEMO_TODAY } from '../data/seedData';
import { useLanguage } from '../i18n/LanguageContext';

interface EscalationsViewProps {
  escalations: EscalationRecord[];
  patients: PatientRecord[];
  scheduledVisits: ScheduledVisit[];
  onUpdateEscalation: (
    escalationId: string,
    nextStatus: EscalationStatus,
    note: string
  ) => void;
  onCreateEscalation: (payload: Omit<EscalationRecord, 'id' | 'history'>) => void;
  onSelectPatient: (patientId: string) => void;
}

export const EscalationsView: React.FC<EscalationsViewProps> = ({
  escalations,
  patients,
  scheduledVisits,
  onUpdateEscalation,
  onCreateEscalation,
  onSelectPatient,
}) => {
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'All' | EscalationStatus>('All');
  const [activeEditId, setActiveEditId] = useState<string | null>(null);
  const [statusDraft, setStatusDraft] = useState<EscalationStatus>('Reviewed');
  const [noteDraft, setNoteDraft] = useState('');
  const [historyOpenId, setHistoryOpenId] = useState<string | null>(null);

  const [showNewForm, setShowNewForm] = useState(false);
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id || '');
  const [newReason, setNewReason] = useState('');
  const [newPriority, setNewPriority] = useState<'Urgent' | 'High' | 'Standard'>('High');
  const [newFacility, setNewFacility] = useState('PHC Kalyanpur · Antenatal High-Risk Clinic');
  const [newClinician, setNewClinician] = useState('Dr. Meenakshi Rao (OB-GYN / MO)');
  const [newNotes, setNewNotes] = useState('');

  const counts = useMemo(
    () => ({
      pending: escalations.filter((e) => e.status === 'Pending').length,
      reviewed: escalations.filter((e) => e.status === 'Reviewed').length,
      resolved: escalations.filter((e) => e.status === 'Resolved').length,
    }),
    [escalations]
  );

  const missedVisits = useMemo(() => {
    const list: {
      id: string;
      patientId: string;
      householdCode: string;
      patientAlias: string;
      scheduledDate: string;
      purpose: string;
    }[] = scheduledVisits
      .filter((v) => v.status === 'Missed')
      .map((v) => ({
        id: v.id,
        patientId: v.patientId,
        householdCode: v.householdCode,
        patientAlias: v.patientAlias,
        scheduledDate: v.scheduledDate,
        purpose: v.purpose,
      }));

    const seenKeys = new Set(list.map((m) => `${m.patientId}-${m.scheduledDate}`));
    for (const p of patients) {
      for (const vh of p.visitHistory) {
        const key = `${p.id}-${vh.date}`;
        if (vh.status === 'Missed' && !seenKeys.has(key)) {
          seenKeys.add(key);
          list.push({
            id: vh.id,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            scheduledDate: vh.date,
            purpose: vh.notes,
          });
        }
      }
      for (const step of p.journeyTimeline) {
        const key = `${p.id}-${step.targetDate}`;
        if (step.status === 'missed' && !seenKeys.has(key)) {
          seenKeys.add(key);
          list.push({
            id: `${p.id}-${step.id}`,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            scheduledDate: step.targetDate,
            purpose: `${step.label}${step.notes ? ` — ${step.notes}` : ''}`,
          });
        }
      }
    }
    return list;
  }, [scheduledVisits, patients]);

  const urgentFollowUps = useMemo(() => {
    const items: {
      id: string;
      patientId: string;
      householdCode: string;
      patientAlias: string;
      title: string;
      dueDate: string;
      priority: string;
    }[] = [];
    for (const p of patients) {
      for (const f of p.pendingFollowUps) {
        if (!f.completed && (f.priority === 'urgent' || f.dueDate <= DEMO_TODAY)) {
          items.push({
            id: f.id,
            patientId: p.id,
            householdCode: p.householdCode,
            patientAlias: p.pseudonym,
            title: f.title,
            dueDate: f.dueDate,
            priority: f.priority,
          });
        }
      }
    }
    return items;
  }, [patients]);

  const filtered = useMemo(() => {
    return escalations.filter((e) => (statusFilter === 'All' ? true : e.status === statusFilter));
  }, [escalations, statusFilter]);

  const handleOpenUpdate = (esc: EscalationRecord) => {
    setActiveEditId(esc.id);
    setStatusDraft(esc.status === 'Pending' ? 'Reviewed' : esc.status === 'Reviewed' ? 'Resolved' : 'Resolved');
    setNoteDraft('');
  };

  const handleSaveUpdate = (e: React.FormEvent, escalationId: string) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    onUpdateEscalation(escalationId, statusDraft, noteDraft.trim());
    setActiveEditId(null);
    setNoteDraft('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pat = patients.find((p) => p.id === newPatientId);
    if (!pat || !newReason.trim()) return;

    onCreateEscalation({
      patientId: pat.id,
      householdCode: pat.householdCode,
      patientAlias: pat.pseudonym,
      reason: newReason.trim(),
      referralDate: DEMO_TODAY,
      priority: newPriority,
      facility: newFacility,
      responsibleClinician: newClinician.trim() || undefined,
      status: 'Pending',
      followUpNotes: newNotes.trim() || 'Referred by ASHA worker for clinical assessment.',
    });
    setNewReason('');
    setNewNotes('');
    setShowNewForm(false);
  };

  return (
    <div className="space-y-6 mhc-fade-up">
      {/* Header & Summary */}
      <section className="mhc-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-text-brand)]">{t('escalationsTitle')}</h2>
            <p className="text-xs text-[var(--color-text-tertiary)] mt-0.5">{t('escalationsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold mhc-btn-primary rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('newReferral')}
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg overflow-x-auto" role="group" aria-label="Filter escalations by status">
          {(
            [
              { id: 'All', label: `${t('allFilter')} (${escalations.length})` },
              { id: 'Pending', label: `${t('statusPending')} (${counts.pending})` },
              { id: 'Reviewed', label: `${t('statusReviewed')} (${counts.reviewed})` },
              { id: 'Resolved', label: `${t('statusResolved')} (${counts.resolved})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] font-semibold'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-brand-hover)] hover:bg-[var(--color-bg-surface-sunken)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Escalation Cards */}
      <section className="space-y-4" aria-label="Escalation Records">
        {filtered.length === 0 ? (
          <div className="mhc-card rounded-xl p-8 text-center text-sm text-[var(--color-text-tertiary)]">
            No escalation records in this status category.
          </div>
        ) : (
          filtered.map((esc) => {
            const statusStyle =
              esc.status === 'Pending'
                ? 'bg-[var(--color-bg-accent)] text-[var(--color-text-on-accent)] border-[var(--color-border-brand)]'
                : esc.status === 'Reviewed'
                ? 'bg-[var(--color-bg-surface-sunken)] text-[var(--color-text-secondary)] border-[var(--color-berry-200)]'
                : 'bg-[var(--color-bg-brand-subtle)] text-[var(--color-text-brand)] border-[var(--color-berry-200)]';

            const priorityStyle =
              esc.priority === 'Urgent'
                ? 'text-[var(--color-text-brand)]'
                : esc.priority === 'High'
                ? 'text-[var(--color-text-secondary)]'
                : 'text-[var(--color-text-tertiary)]';

            return (
              <article
                key={esc.id}
                data-testid={`escalation-card-${esc.id}`}
                className="mhc-card mhc-card-hover rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[var(--color-text-tertiary)]">
                    <span className="font-semibold text-[var(--color-text-brand)]">{esc.householdCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>Referred {esc.referralDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${priorityStyle}`}>{esc.priority} Priority</span>
                  </div>

                  <span
                    data-testid={`escalation-status-${esc.id}`}
                    className={`font-semibold inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border ${statusStyle}`}
                  >
                    {esc.status === 'Pending' && <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status === 'Reviewed' && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status === 'Resolved' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    {esc.status}
                  </span>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onSelectPatient(esc.patientId)}
                    className="text-sm font-medium text-[var(--color-text-brand)] hover:underline"
                  >
                    {esc.patientAlias}
                  </button>
                  <h3 className="text-base font-semibold text-[var(--color-text-primary)] mt-0.5">{esc.reason}</h3>
                </div>

                <div className="text-xs text-[var(--color-text-secondary)] flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[var(--color-text-brand)] shrink-0" aria-hidden="true" />
                    <span>Facility: {esc.facility}</span>
                  </span>
                  {esc.responsibleClinician && (
                    <span className="font-medium text-[var(--color-text-brand)]">
                      {t('responsibleClinicianLabel')}: {esc.responsibleClinician}
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] text-sm text-[var(--color-text-primary)]">
                  <span className="text-xs font-medium text-[var(--color-text-tertiary)] block mb-0.5">Latest Follow-up Notes</span>
                  {esc.followUpNotes}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenUpdate(esc)}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold mhc-btn-primary rounded-lg"
                  >
                    Update Status & Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryOpenId((cur) => (cur === esc.id ? null : esc.id))}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg"
                  >
                    {historyOpenId === esc.id ? 'Hide History' : `Referral History (${esc.history.length})`}
                  </button>
                </div>

                {/* Inline Status & Notes Update Form */}
                {activeEditId === esc.id && (
                  <form
                    onSubmit={(e) => handleSaveUpdate(e, esc.id)}
                    className="pt-3 border-t border-[var(--color-border-subtle)] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor={`status-${esc.id}`} className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                          New Status
                        </label>
                        <select
                          id={`status-${esc.id}`}
                          value={statusDraft}
                          onChange={(e) => setStatusDraft(e.target.value as EscalationStatus)}
                          className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Reviewed">Reviewed</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor={`note-${esc.id}`} className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                          Follow-up Note (Required)
                        </label>
                        <input
                          id={`note-${esc.id}`}
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          required
                          placeholder="e.g., Confirmed PHC doctor review and counseling call completed"
                          className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 py-1.5 text-xs font-semibold mhc-btn-primary rounded-lg"
                      >
                        Save Update
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveEditId(null)}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium mhc-btn-secondary rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Referral History Timeline */}
                {historyOpenId === esc.id && (
                  <div className="pt-3 border-t border-[var(--color-border-subtle)] space-y-2">
                    <div className="text-xs font-semibold text-[var(--color-text-brand)]">Referral Audit History</div>
                    <ul className="space-y-2">
                      {esc.history.map((h) => (
                        <li key={h.id} className="text-xs bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-subtle)] rounded-lg p-2.5 space-y-0.5">
                          <div className="flex items-center justify-between font-mono tabular-nums text-[var(--color-text-tertiary)]">
                            <span>{h.date} · {h.actor}</span>
                            <span className="font-semibold text-[var(--color-text-brand)]">{h.status}</span>
                          </div>
                          <p className="text-[var(--color-text-secondary)]">{h.note}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* High-Priority Alerts, Missed Checkups & Pending Follow-ups */}
      <section
        aria-label={t('alertsAndMissedHeading')}
        data-testid="alerts-missed-section"
        className="mhc-card rounded-xl p-5 space-y-4"
      >
        <h3 className="text-base font-semibold text-[var(--color-text-brand)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--color-text-brand)]" aria-hidden="true" />
          {t('alertsAndMissedHeading')} ({missedVisits.length + urgentFollowUps.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {missedVisits.map((mv) => (
            <div
              key={mv.id}
              data-testid={`missed-alert-${mv.householdCode}`}
              className="p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-berry-200)] text-xs space-y-1 mhc-mint-glow"
            >
              <div className="flex items-center justify-between font-mono">
                <span className="font-semibold text-[var(--color-text-brand)]">
                  {mv.householdCode} · {t('statusMissed')}
                </span>
                <span className="text-[var(--color-text-tertiary)]">{mv.scheduledDate}</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectPatient(mv.patientId)}
                className="font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-text-brand-hover)] text-left transition-colors"
              >
                {mv.patientAlias}
              </button>
              <p className="text-[var(--color-text-secondary)]">{mv.purpose}</p>
            </div>
          ))}

          {urgentFollowUps.map((fu) => (
            <div
              key={fu.id}
              className="p-3.5 rounded-lg bg-[var(--color-bg-surface-sunken)] border border-[var(--color-border-brand)] text-xs space-y-1"
            >
              <div className="flex items-center justify-between font-mono">
                <span className="font-semibold text-[var(--color-text-brand)]">
                  {fu.householdCode} · {fu.priority === 'urgent' ? t('urgentOnly') : t('followUpLabel')}
                </span>
                <span className="text-[var(--color-text-tertiary)]">{fu.dueDate}</span>
              </div>
              <button
                type="button"
                onClick={() => onSelectPatient(fu.patientId)}
                className="font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-text-brand-hover)] text-left transition-colors"
              >
                {fu.patientAlias}
              </button>
              <p className="text-[var(--color-text-secondary)]">{fu.title}</p>
            </div>
          ))}
        </div>
      </section>

      {/* New Referral Modal */}
      {showNewForm && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-referral-title"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="bg-[var(--color-bg-surface)] border border-[var(--color-berry-200)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] pb-3">
              <h3 id="new-referral-title" className="text-base font-semibold text-[var(--color-text-brand)]">
                Create New Escalation / Referral
              </h3>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                aria-label="Close new referral dialog"
                className="w-9 h-9 rounded-lg hover:bg-[var(--color-bg-surface-sunken)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="ref-patient" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Patient Household
                </label>
                <select
                  id="ref-patient"
                  value={newPatientId}
                  onChange={(e) => setNewPatientId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.householdCode} — {p.pseudonym}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ref-priority" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Priority
                  </label>
                  <select
                    id="ref-priority"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as 'Urgent' | 'High' | 'Standard')}
                    className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Standard">Standard</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ref-facility" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                    Referred Facility
                  </label>
                  <select
                    id="ref-facility"
                    value={newFacility}
                    onChange={(e) => setNewFacility(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                  >
                    <option value="PHC Kalyanpur · Antenatal High-Risk Clinic">PHC Kalyanpur</option>
                    <option value="CHC Kalyanpur · Medical Officer & Tele-MANAS Desk">CHC Kalyanpur</option>
                    <option value="District Hospital · Obstetric & Maternal Mental Health">District Hospital</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ref-clinician" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  {t('responsibleClinicianLabel')}
                </label>
                <input
                  id="ref-clinician"
                  type="text"
                  value={newClinician}
                  onChange={(e) => setNewClinician(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="ref-reason" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Referral Reason
                </label>
                <input
                  id="ref-reason"
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  required
                  placeholder="e.g., Persistent elevated BP 146/94 or EPDS elevated distress"
                  className="w-full min-h-[44px] px-3 py-2 text-sm mhc-input rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="ref-notes" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Initial Follow-up Notes
                </label>
                <textarea
                  id="ref-notes"
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Observations, vital readings, or family instructions..."
                  className="w-full px-3 py-2 text-sm mhc-input rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium mhc-btn-secondary rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 text-sm font-semibold mhc-btn-primary rounded-lg"
              >
                Submit Referral
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
