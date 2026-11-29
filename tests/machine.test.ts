import { describe, it, expect } from 'vitest';
import {
  transition,
  initialState,
  getAvailableEvents,
  isValidTransition,
  type ConsentContext,
  type ConsentEvent,
} from '../src/state/machine';

/** Run a sequence of events from a starting context. */
function walk(start: ConsentContext, ...events: ConsentEvent[]): ConsentContext {
  return events.reduce((ctx, ev) => transition(ctx, ev), start);
}

const atNotice = walk(initialState, { type: 'START_CASE' });
const atReadAloud = walk(atNotice, { type: 'ACCEPT_NOTICE' });
const atAssent = walk(atReadAloud, { type: 'COMPLETE_READ_ALOUD' });
const atTeachback = walk(atAssent, { type: 'GIVE_ASSENT' });

describe('state machine — legal transitions', () => {
  it('starts in CASE_SETUP with attempt 0', () => {
    expect(initialState.state).toBe('CASE_SETUP');
    expect(initialState.attempt).toBe(0);
  });

  it('walks the happy path to CONFIRMED_BY_TEACHBACK', () => {
    const done = walk(
      atTeachback,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: true },
      { type: 'DECIDE' },
      { type: 'COMPLETE_VOLUNTARINESS' },
      { type: 'CAPTURE_THUMB' },
      { type: 'REVIEW_COMPLETE' },
      { type: 'SEAL_CAPSULE' },
      { type: 'GENERATE_CERTIFICATE' }
    );

    expect(done.state).toBe('COMPLETE');
    expect(done.outcome).toBe('CONFIRMED_BY_TEACHBACK');
  });

  it('refusing the notice ends NOT_CONFIRMED with no sealable record', () => {
    const done = transition(atNotice, { type: 'REFUSE_NOTICE' });
    expect(done.state).toBe('COMPLETE');
    expect(done.outcome).toBe('NOT_CONFIRMED');
  });

  it('refusing assent ends NOT_CONFIRMED', () => {
    const done = transition(atAssent, { type: 'REFUSE_ASSENT' });
    expect(done.state).toBe('COMPLETE');
    expect(done.outcome).toBe('NOT_CONFIRMED');
  });

  it('a failed teach-back routes to WITNESS_GATE, never to VOLUNTARINESS', () => {
    const checking = transition(atTeachback, {
      type: 'COMPLETE_TEACHBACK',
      allFactsPresent: false,
    });
    expect(checking.state).toBe('CHECKING');

    const decided = transition(checking, { type: 'DECIDE' });
    expect(decided.state).toBe('WITNESS_GATE');
  });

  it('witness STOP ends NOT_CONFIRMED even though facts failed', () => {
    const gate = walk(
      atTeachback,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' }
    );
    const done = transition(gate, { type: 'STOP' });
    expect(done.state).toBe('COMPLETE');
    expect(done.outcome).toBe('NOT_CONFIRMED');
  });

  it('witness override reaches VOLUNTARINESS and labels the outcome', () => {
    const gate = walk(
      atTeachback,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' }
    );
    const overridden = transition(gate, { type: 'WITNESS_OVERRIDE' });
    expect(overridden.state).toBe('VOLUNTARINESS');
    expect(overridden.outcome).toBe('CONFIRMED_WITH_WITNESS_OVERRIDE');
    expect(overridden.witnessOverride).toBe(true);

    const done = walk(
      overridden,
      { type: 'COMPLETE_VOLUNTARINESS' },
      { type: 'CAPTURE_THUMB' },
      { type: 'REVIEW_COMPLETE' },
      { type: 'SEAL_CAPSULE' },
      { type: 'GENERATE_CERTIFICATE' }
    );
    // The override label must survive to the end, not be reset to BY_TEACHBACK.
    expect(done.outcome).toBe('CONFIRMED_WITH_WITNESS_OVERRIDE');
  });
});

describe('state machine — attempts capped at 3', () => {
  it('increments attempt on each re-explain and never exceeds maxAttempts', () => {
    let ctx = walk(
      atTeachback,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' }
    );
    expect(ctx.state).toBe('WITNESS_GATE');
    expect(ctx.attempt).toBe(1);

    ctx = transition(ctx, { type: 'REEXPLAIN' });
    expect(ctx.state).toBe('TEACHBACK_PROMPTED');
    expect(ctx.attempt).toBe(2);

    ctx = walk(
      ctx,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' },
      { type: 'REEXPLAIN' }
    );
    expect(ctx.attempt).toBe(3);

    // From attempt 3 the gate must refuse another re-explain.
    ctx = walk(
      ctx,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' }
    );
    expect(ctx.state).toBe('WITNESS_GATE');
    expect(ctx.attempt).toBe(3);

    const fourth = transition(ctx, { type: 'REEXPLAIN' });
    expect(fourth).toBe(ctx);
    expect(fourth.attempt).toBe(3);
  });
});

describe('state machine — illegal transitions rejected', () => {
  const illegal: Array<[string, ConsentContext, ConsentEvent]> = [
    ['CASE_SETUP cannot accept a notice it never played', initialState, { type: 'ACCEPT_NOTICE' }],
    ['CASE_SETUP cannot be stopped from here', initialState, { type: 'STOP' }],
    ['READ_ALOUD cannot grant assent', atReadAloud, { type: 'GIVE_ASSENT' }],
    ['ASSENT cannot complete a teach-back', atAssent, { type: 'COMPLETE_TEACHBACK', allFactsPresent: true }],
    ['PRECONSENT_NOTICE cannot seal a capsule', atNotice, { type: 'SEAL_CAPSULE' }],
    ['TEACHBACK_OPEN cannot capture a thumb', atTeachback, { type: 'CAPTURE_THUMB' }],
    ['TERMINAL COMPLETE cannot restart', { ...initialState, state: 'COMPLETE' }, { type: 'START_CASE' }],
    ['TERMINAL COMPLETE cannot be reviewed', { ...initialState, state: 'COMPLETE' }, { type: 'REVIEW_COMPLETE' }],
  ];

  for (const [label, ctx, ev] of illegal) {
    it(label, () => {
      expect(transition(ctx, ev)).toBe(ctx);
      expect(isValidTransition(ctx, ev)).toBe(false);
    });
  }
});

describe('state machine — outcome invariant', () => {
  it('cannot reach CONFIRMED_BY_TEACHBACK with a non-PRESENT fact', () => {
    const done = walk(
      atTeachback,
      { type: 'COMPLETE_TEACHBACK', allFactsPresent: false },
      { type: 'DECIDE' },
      { type: 'WITNESS_OVERRIDE' },
      { type: 'COMPLETE_VOLUNTARINESS' },
      { type: 'CAPTURE_THUMB' },
      { type: 'REVIEW_COMPLETE' },
      { type: 'SEAL_CAPSULE' },
      { type: 'GENERATE_CERTIFICATE' }
    );
    expect(done.outcome).not.toBe('CONFIRMED_BY_TEACHBACK');
  });

  it('exposes the events each state accepts', () => {
    expect(getAvailableEvents('CASE_SETUP')).toEqual(['START_CASE']);
    expect(getAvailableEvents('WITNESS_GATE')).toContain('WITNESS_OVERRIDE');
    expect(getAvailableEvents('COMPLETE')).toEqual([]);
  });
});