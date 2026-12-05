import { useState, type FormEvent } from 'react';
import { t } from '../i18n';
import { seedFacts } from '../data/seed';
import { calculateEMI, validateLoanInputs } from '../lib/loan';
import type { CaseInfo } from '../state/case';
import { CheckIcon } from '../components/Icons';

interface Props {
  onStart: (info: CaseInfo) => void;
  onCancel: () => void;
}

const ID_TYPES = ['आधार / Aadhaar', 'वोटर ID / Voter ID', 'ड्राइविंग लाइसेंस / DL', 'अन्य / Other'];

type ErrorMap = Partial<Record<'subject' | 'operator' | 'witness' | 'last4' | 'identity' | 'principal' | 'rate' | 'tenure', string>>;

export function CaseSetup({ onStart, onCancel }: Props) {
  // Operator identity fields use plain inputs so OS dictation can fill them.
  const [subjectName, setSubjectName] = useState('');
  const [place, setPlace] = useState('');
  const [operatorName, setOperatorName] = useState('');
  const [witnessName, setWitnessName] = useState('');
  const [witnessRelation, setWitnessRelation] = useState('');
  const [witnessIdType, setWitnessIdType] = useState<string>(ID_TYPES[0] ?? 'आधार / Aadhaar');
  const [witnessIdLast4, setWitnessIdLast4] = useState('');

  // Editable loan facts. The instalment is never typed: it is derived.
  const [principal, setPrincipal] = useState(50000);
  const [annualRate, setAnnualRate] = useState(24);
  const [tenureMonths, setTenureMonths] = useState(24);

  const [mockVerified, setMockVerified] = useState(false);
  const [errors, setErrors] = useState<ErrorMap>({});

  const emi = calculateEMI(principal, annualRate, tenureMonths);

  function validate(): ErrorMap {
    const next: ErrorMap = {};
    if (subjectName.trim().length < 2) next.subject = t('required');
    if (operatorName.trim().length < 2) next.operator = t('required');
    if (witnessName.trim().length < 2) next.witness = t('required');
    if (!/^\d{4}$/.test(witnessIdLast4)) next.last4 = t('numericOnly');
    if (!mockVerified) next.identity = t('required');
    const loanErrors = validateLoanInputs(principal, annualRate, tenureMonths);
    if (loanErrors.principal) next.principal = t(loanErrors.principal);
    if (loanErrors.annualRate) next.rate = t(loanErrors.annualRate);
    if (loanErrors.tenureMonths) next.tenure = t(loanErrors.tenureMonths);
    return next;
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const facts = seedFacts.map((fact) => {
      switch (fact.id) {
        case 'interest_rate':
          return { ...fact, value: annualRate };
        case 'loan_amount':
          return { ...fact, value: principal };
        case 'monthly_instalment':
          return { ...fact, value: emi };
        case 'tenure':
          return { ...fact, value: tenureMonths };
        default:
          return fact;
      }
    });

    onStart({
      subject_name: subjectName.trim(),
      place: place.trim(),
      operator_name: operatorName.trim(),
      witness: {
        name: witnessName.trim(),
        relation: witnessRelation.trim(),
        id_type: witnessIdType,
        id_last4: witnessIdLast4,
      },
      identity_check: { method: 'MOCK_OTP', verified: mockVerified, demo: true },
      facts,
    });
  }

  return (
    <form className="screen" onSubmit={handleSubmit} noValidate>
      <h2 className="screen-title">{t('caseSetup')}</h2>

      <div className="field-grid">
        <label className="field">
          <span className="field-label">
            {t('subjectName')} <span className="field-lang">हिं</span>
          </span>
          <input
            type="text"
            lang="hi"
            autoComplete="off"
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="जैसे: सुनीता देवी"
          />
          {errors.subject && <span className="field-error">{errors.subject}</span>}
        </label>

        <label className="field">
          <span className="field-label">
            {t('place')} <span className="field-lang">हिं</span>
          </span>
          <input
            type="text"
            lang="hi"
            autoComplete="off"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="जैसे: बाराबंकी"
          />
        </label>

        <label className="field">
          <span className="field-label">{t('operatorName')}</span>
          <input
            type="text"
            autoComplete="off"
            value={operatorName}
            onChange={(e) => setOperatorName(e.target.value)}
          />
          {errors.operator && <span className="field-error">{errors.operator}</span>}
        </label>

        <label className="field">
          <span className="field-label">
            {t('witnessName')} <span className="field-lang">हिं</span>
          </span>
          <input
            type="text"
            lang="hi"
            autoComplete="off"
            value={witnessName}
            onChange={(e) => setWitnessName(e.target.value)}
          />
          {errors.witness && <span className="field-error">{errors.witness}</span>}
        </label>

        <label className="field">
          <span className="field-label">{t('witnessRelation')}</span>
          <input
            type="text"
            lang="hi"
            autoComplete="off"
            value={witnessRelation}
            onChange={(e) => setWitnessRelation(e.target.value)}
            placeholder="जैसे: पड़ोसी"
          />
        </label>

        <label className="field">
          <span className="field-label">{t('witnessIdType')}</span>
          <select value={witnessIdType} onChange={(e) => setWitnessIdType(e.target.value)}>
            {ID_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">{t('witnessIdLast4')}</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            value={witnessIdLast4}
            onChange={(e) => setWitnessIdLast4(e.target.value.replace(/\D/g, ''))}
            placeholder="1234"
          />
          {errors.last4 && <span className="field-error">{errors.last4}</span>}
        </label>
      </div>

      <section className="mock-block">
        <div className="mock-head">
          <span className="mock-badge">{t('mockBadge')}</span>
          <span className="mock-note">
            Placeholder only. No Aadhaar number is collected, sent or stored.
          </span>
        </div>
        <button
          type="button"
          className={mockVerified ? 'btn-secondary btn-verified' : 'btn-secondary'}
          onClick={() => setMockVerified((v) => !v)}
        >
          {mockVerified && <CheckIcon size={16} />}
          <span>{t('verifyAadhaar')}</span>
        </button>
        {errors.identity && <span className="field-error">{errors.identity}</span>}
      </section>

      <section className="facts-block">
        <h3 className="facts-title">{t('loanFacts')}</h3>
        <div className="field-grid">
          <label className="field">
            <span className="field-label">{t('loanAmount')} (₹)</span>
            <input
              type="number"
              min={1000}
              step={500}
              value={principal}
              onChange={(e) => setPrincipal(Number(e.target.value) || 0)}
            />
            {errors.principal && <span className="field-error">{errors.principal}</span>}
          </label>
          <label className="field">
            <span className="field-label">{t('interestRate')} (%)</span>
            <input
              type="number"
              min={1}
              max={60}
              step={0.5}
              value={annualRate}
              onChange={(e) => setAnnualRate(Number(e.target.value) || 0)}
            />
            {errors.rate && <span className="field-error">{errors.rate}</span>}
          </label>
          <label className="field">
            <span className="field-label">{t('tenure')} (months)</span>
            <input
              type="number"
              min={1}
              max={360}
              step={1}
              value={tenureMonths}
              onChange={(e) => setTenureMonths(Number(e.target.value) || 0)}
            />
            {errors.tenure && <span className="field-error">{errors.tenure}</span>}
          </label>
          <div className="field field-derived">
            <span className="field-label">{t('monthlyInstalment')}</span>
            <output className="derived-value">₹{emi.toLocaleString('en-IN')}</output>
            <span className="field-hint">Computed, not typed (reducing balance)</span>
          </div>
        </div>
        <p className="facts-collateral">
          {t('collateral')}: <strong>none</strong> — no land or jewellery pledged.
        </p>
      </section>

      <div className="actions">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          {t('back')}
        </button>
        <button type="submit" className="btn-primary btn-compact">
          {t('next')}
        </button>
      </div>
    </form>
  );
}