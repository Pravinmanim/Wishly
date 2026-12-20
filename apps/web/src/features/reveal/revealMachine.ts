import type { RevealAction, RevealState, Step } from './types.ts';

export const NEXT: Record<Step, Step | null> = {
  welcome: 'gift',
  gift: 'opening',
  opening: 'gallery',
  gallery: 'letter',
  letter: 'celebration',
  celebration: 'final',
  final: null,
};

export const ALL_STEPS: ReadonlyArray<Step> = [
  'welcome',
  'gift',
  'opening',
  'gallery',
  'letter',
  'celebration',
  'final',
];

/**
 * Advances the reveal finite state machine by one legal transition.
 * Impossible transitions (e.g., jumping to letter before opening the gift)
 * cannot be produced.
 */
export function advance(step: Step, skipGallery: boolean): Step {
  let next = NEXT[step];
  if (next === 'gallery' && skipGallery) {
    next = 'letter';
  }
  return next ?? step;
}

export function getVisibleSteps(skipGallery: boolean): ReadonlyArray<Step> {
  return skipGallery ? ALL_STEPS.filter((s) => s !== 'gallery') : ALL_STEPS;
}

export function splitLetterLines(letterText: string): string[] {
  const normalized = letterText.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return [];
  }
  return normalized.split('\n');
}

export const INITIAL_REVEAL_STATE: RevealState = {
  step: 'welcome',
  photoIndex: 0,
  photoDirection: 1,
  visibleLineCount: 1,
  candlesBlown: false,
};

export function revealReducer(
  state: RevealState,
  action: RevealAction,
): RevealState {
  switch (action.type) {
    case 'START': {
      if (state.step !== 'welcome') {
        return state;
      }
      return {
        ...state,
        step: advance(state.step, action.skipGallery),
      };
    }

    case 'ADVANCE': {
      const nextStep = advance(state.step, action.skipGallery);
      if (nextStep === state.step) {
        return state;
      }
      return {
        ...state,
        step: nextStep,
        visibleLineCount: nextStep === 'letter' ? 1 : state.visibleLineCount,
      };
    }

    case 'SKIP_OPENING': {
      if (state.step !== 'opening') {
        return state;
      }
      return {
        ...state,
        step: advance('opening', action.skipGallery),
      };
    }

    case 'PREV_PHOTO': {
      if (state.photoIndex <= 0) {
        return state;
      }
      return {
        ...state,
        photoIndex: state.photoIndex - 1,
        photoDirection: -1,
      };
    }

    case 'NEXT_PHOTO': {
      if (action.photoCount <= 0 || state.photoIndex >= action.photoCount - 1) {
        return state;
      }
      return {
        ...state,
        photoIndex: state.photoIndex + 1,
        photoDirection: 1,
      };
    }

    case 'GO_TO_PHOTO': {
      if (
        action.photoCount <= 0 ||
        action.index < 0 ||
        action.index >= action.photoCount ||
        action.index === state.photoIndex
      ) {
        return state;
      }
      return {
        ...state,
        photoDirection: action.index > state.photoIndex ? 1 : -1,
        photoIndex: action.index,
      };
    }

    case 'REVEAL_NEXT_LINE': {
      if (action.lineCount <= 0 || state.visibleLineCount >= action.lineCount) {
        return state;
      }
      return {
        ...state,
        visibleLineCount: state.visibleLineCount + 1,
      };
    }

    case 'REVEAL_ALL_LINES': {
      if (action.lineCount <= 0) {
        return state;
      }
      return {
        ...state,
        visibleLineCount: action.lineCount,
      };
    }

    case 'BLOW_CANDLES': {
      if (state.candlesBlown) {
        return state;
      }
      return {
        ...state,
        candlesBlown: true,
      };
    }

    case 'REPLAY': {
      return INITIAL_REVEAL_STATE;
    }
  }
}
