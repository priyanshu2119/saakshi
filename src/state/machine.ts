// State machine for SAAKSHI consent flow
// Implements SPEC.md section 3

export type ConsentState =
  | 'CASE_SETUP'
  | 'PRECONSENT_NOTICE'
  | 'READ_ALOUD'
  | 'ASSENT'
  | 'TEACHBACK_OPEN'
  | 'CHECKING'
  | 'DECISION'
  | 'WITNESS_GATE'
  | 'TEACHBACK_PROMPTED'
  | 'VOLUNTARINESS'
  | 'THUMB'
  | 'REVIEW'
  | 'SEAL'
  | 'CERTIFICATE'
  | 'COMPLETE';

export type ConsentOutcome =
  | 'CONFIRMED_BY_TEACHBACK'
  | 'CONFIRMED_WITH_WITNESS_OVERRIDE'
  | 'NOT_CONFIRMED';

export interface ConsentContext {
  state: ConsentState;
  attempt: number;
  maxAttempts: number;
  factsPresent: boolean;
  outcome?: ConsentOutcome;
  witnessOverride?: boolean;
}

export type ConsentEvent =
  | { type: 'START_CASE' }
  | { type: 'ACCEPT_NOTICE' }
  | { type: 'REFUSE_NOTICE' }
  | { type: 'COMPLETE_READ_ALOUD' }
  | { type: 'GIVE_ASSENT' }
  | { type: 'REFUSE_ASSENT' }
  | { type: 'COMPLETE_TEACHBACK'; allFactsPresent: boolean }
  | { type: 'DECIDE' }
  | { type: 'REEXPLAIN' }
  | { type: 'WITNESS_OVERRIDE' }
  | { type: 'STOP' }
  | { type: 'COMPLETE_VOLUNTARINESS' }
  | { type: 'CAPTURE_THUMB' }
  | { type: 'REVIEW_COMPLETE' }
  | { type: 'SEAL_CAPSULE' }
  | { type: 'GENERATE_CERTIFICATE' };

export const initialState: ConsentContext = {
  state: 'CASE_SETUP',
  attempt: 0,
  maxAttempts: 3,
  factsPresent: false,
};

export function transition(
  context: ConsentContext,
  event: ConsentEvent
): ConsentContext {
  const { state, attempt, maxAttempts } = context;

  switch (state) {
    case 'CASE_SETUP':
      if (event.type === 'START_CASE') {
        return { ...context, state: 'PRECONSENT_NOTICE' };
      }
      break;

    case 'PRECONSENT_NOTICE':
      if (event.type === 'ACCEPT_NOTICE') {
        return { ...context, state: 'READ_ALOUD' };
      }
      if (event.type === 'REFUSE_NOTICE') {
        return { ...context, state: 'COMPLETE', outcome: 'NOT_CONFIRMED' };
      }
      break;

    case 'READ_ALOUD':
      if (event.type === 'COMPLETE_READ_ALOUD') {
        return { ...context, state: 'ASSENT' };
      }
      break;

    case 'ASSENT':
      if (event.type === 'GIVE_ASSENT') {
        return { ...context, state: 'TEACHBACK_OPEN', attempt: 1 };
      }
      if (event.type === 'REFUSE_ASSENT') {
        return { ...context, state: 'COMPLETE', outcome: 'NOT_CONFIRMED' };
      }
      break;

    case 'TEACHBACK_OPEN':
    case 'TEACHBACK_PROMPTED':
      if (event.type === 'COMPLETE_TEACHBACK') {
        return {
          ...context,
          state: 'CHECKING',
          factsPresent: event.allFactsPresent,
        };
      }
      break;

    case 'CHECKING':
      if (event.type === 'DECIDE') {
        // SPEC 3 step 7: every fact PRESENT -> VOLUNTARINESS; otherwise WITNESS_GATE.
        return {
          ...context,
          state: context.factsPresent ? 'VOLUNTARINESS' : 'WITNESS_GATE',
        };
      }
      break;

    case 'WITNESS_GATE':
      if (event.type === 'REEXPLAIN') {
        // SPEC 3, step 8: after attempt 3 only override or stop remain.
        if (attempt >= maxAttempts) {
          return context;
        }
        return {
          ...context,
          state: 'TEACHBACK_PROMPTED',
          attempt: attempt + 1,
        };
      }
      if (event.type === 'WITNESS_OVERRIDE') {
        return {
          ...context,
          state: 'VOLUNTARINESS',
          outcome: 'CONFIRMED_WITH_WITNESS_OVERRIDE',
          witnessOverride: true,
        };
      }
      if (event.type === 'STOP') {
        return { ...context, state: 'COMPLETE', outcome: 'NOT_CONFIRMED' };
      }
      break;

    case 'VOLUNTARINESS':
      if (event.type === 'COMPLETE_VOLUNTARINESS') {
        return { ...context, state: 'THUMB' };
      }
      break;

    case 'THUMB':
      if (event.type === 'CAPTURE_THUMB') {
        return { ...context, state: 'REVIEW' };
      }
      break;

    case 'REVIEW':
      if (event.type === 'REVIEW_COMPLETE') {
        return { ...context, state: 'SEAL' };
      }
      break;

    case 'SEAL':
      if (event.type === 'SEAL_CAPSULE') {
        return { ...context, state: 'CERTIFICATE' };
      }
      break;

    case 'CERTIFICATE':
      if (event.type === 'GENERATE_CERTIFICATE') {
        // Set final outcome if not already set
        const finalOutcome = context.outcome || (context.factsPresent ? 'CONFIRMED_BY_TEACHBACK' : 'NOT_CONFIRMED');
        return { ...context, state: 'COMPLETE', outcome: finalOutcome };
      }
      break;

    case 'COMPLETE':
      // Terminal state, no transitions
      break;
  }

  // Invalid transition, return unchanged context
  return context;
}

// Helper to check if a transition is valid
export function isValidTransition(
  context: ConsentContext,
  event: ConsentEvent
): boolean {
  const next = transition(context, event);
  return next !== context;
}

// Helper to get available events for current state
export function getAvailableEvents(state: ConsentState): ConsentEvent['type'][] {
  switch (state) {
    case 'CASE_SETUP':
      return ['START_CASE'];
    case 'PRECONSENT_NOTICE':
      return ['ACCEPT_NOTICE', 'REFUSE_NOTICE'];
    case 'READ_ALOUD':
      return ['COMPLETE_READ_ALOUD'];
    case 'ASSENT':
      return ['GIVE_ASSENT', 'REFUSE_ASSENT'];
    case 'TEACHBACK_OPEN':
    case 'TEACHBACK_PROMPTED':
      return ['COMPLETE_TEACHBACK'];
    case 'CHECKING':
      return ['DECIDE'];
    case 'DECISION':
      // Transitional state from SPEC 3; the CHECKING screen carries the decision.
      return [];
    case 'WITNESS_GATE':
      return ['REEXPLAIN', 'WITNESS_OVERRIDE', 'STOP'];
    case 'VOLUNTARINESS':
      return ['COMPLETE_VOLUNTARINESS'];
    case 'THUMB':
      return ['CAPTURE_THUMB'];
    case 'REVIEW':
      return ['REVIEW_COMPLETE'];
    case 'SEAL':
      return ['SEAL_CAPSULE'];
    case 'CERTIFICATE':
      return ['GENERATE_CERTIFICATE'];
    case 'COMPLETE':
      return [];
  }
}
