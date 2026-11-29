import { calculateEMI } from '../lib/loan';

export interface Fact {
  id: string;
  label_hi: string;
  label_en: string;
  value: number | string;
  unit?: string;
  read_aloud_hi: string;
  read_aloud_en: string;
}

// Seed case: KFS loan facts
const principal = 50000;
const annualRate = 24;
const tenureMonths = 24;
const emi = calculateEMI(principal, annualRate, tenureMonths);

export const seedFacts: Fact[] = [
  {
    id: 'interest_rate',
    label_hi: 'ब्याज दर',
    label_en: 'Interest rate',
    value: annualRate,
    unit: '%',
    read_aloud_hi: 'ब्याज दर चौबीस प्रतिशत सालाना है।',
    read_aloud_en: 'The interest rate is twenty-four percent per year.',
  },
  {
    id: 'loan_amount',
    label_hi: 'कर्ज़ राशि',
    label_en: 'Loan amount',
    value: principal,
    unit: '₹',
    read_aloud_hi: 'आपको पचास हज़ार रुपये का कर्ज़ मिल रहा है।',
    read_aloud_en: 'You are receiving a loan of fifty thousand rupees.',
  },
  {
    id: 'monthly_instalment',
    label_hi: 'मासिक किस्त',
    label_en: 'Monthly instalment',
    value: emi,
    unit: '₹',
    read_aloud_hi: 'आपको हर महीने दो हज़ार छह सौ चौवालीस रुपये की किस्त देनी होगी।',
    read_aloud_en: 'You will have to pay a monthly instalment of two thousand six hundred forty-four rupees.',
  },
  {
    id: 'tenure',
    label_hi: 'अवधि',
    label_en: 'Tenure',
    value: tenureMonths,
    unit: 'months',
    read_aloud_hi: 'यह किस्तें चौबीस महीने, यानी दो साल तक चलेंगी।',
    read_aloud_en: 'These instalments will run for twenty-four months, that is two years.',
  },
  {
    id: 'collateral',
    label_hi: 'गिरवी',
    label_en: 'Collateral',
    value: 'none',
    read_aloud_hi: 'इस कर्ज़ के लिए आपकी कोई ज़मीन या गहना गिरवी नहीं रखा जाएगा।',
    read_aloud_en: 'No land or jewellery will be pledged as collateral for this loan.',
  },
];

export function getFactById(id: string): Fact | undefined {
  return seedFacts.find((f) => f.id === id);
}
