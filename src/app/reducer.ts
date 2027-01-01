import type {Entry} from "../utils/library";
import type { MessageType } from "../types/protobuf";

export type StateUpdater<T> = T | ((prev: T) => T);

type Draft = Record<string, any>;
const emptyHistory = { past: [] as Draft[], future: [] as Draft[], grouped: false };
export interface AppState {
    history: typeof emptyHistory;
    recipeRevision: number;
    librarySource: Entry | null;
    holding: boolean;
    snapEnabled: boolean;
    newProfileModalOpen: boolean;
    messageType: MessageType;
    profile: Record<string, any> | null;
    base64In: string;
    base64Valid: boolean;
    decodeError: string | null;
    wireFallbackAvailable: boolean;
    wireFallbackGuess: {
        guessed: Record<string, unknown>;
        normalized: string;
    } | null;
    draggingIdx: number | null;
    dragInfo: {
        idx: number;
        secs: number;
        rawX: number;
        rawY: number;
    } | null;
    draggingAirIdx: number | null;
    airDragInfo: {
        idx: number;
        rawX: number;
        rawY: number;
        percent: number;
    } | null;
    parseOpen: boolean;
    tempUnit: "C" | "F";
    menuAnchorEl: HTMLElement | null;
    profileDirty: boolean;
    proConvertModalOpen: boolean;
    transferOpen: boolean;
}

export const initialAppState: AppState = {
    history: emptyHistory,
    recipeRevision: 0,
    librarySource: null,
    holding: false,
    snapEnabled: true,
    newProfileModalOpen: false,
    messageType: null,
    profile: null,
    base64In: "",
    base64Valid: false,
    decodeError: null,
    wireFallbackAvailable: false,
    wireFallbackGuess: null,
    draggingIdx: null,
    dragInfo: null,
    draggingAirIdx: null,
    airDragInfo: null,
    parseOpen: false,
    tempUnit: "C",
    menuAnchorEl: null,
    profileDirty: false,
    proConvertModalOpen: false,
    transferOpen: false,
};

export type AppAction =
    | {type:"hold"; active:boolean}
    | { type: "edit"; value: StateUpdater<Draft> }
    | { type: "undo" | "redo" }
    | {
          type: "setField";
          key: keyof AppState;
          value: StateUpdater<AppState[keyof AppState]>;
      }
    | {
          type: "setMany";
          value: Partial<AppState>;
      };

export function appReducer(state: AppState, action: AppAction): AppState {
    switch (action.type) {
        case "hold":
            return { ...state, holding:action.active, history:{...state.history, grouped:false} };
        case "edit": {
            if (!state.profile) return state;
            const profile = typeof action.value === "function" ? action.value(state.profile) : action.value;
            const { past, grouped } = state.history;
            const dragging = state.holding || state.draggingIdx !== null || state.draggingAirIdx !== null;
            return { ...state, profile, history: {
                past: dragging && grouped ? past : [...past.slice(-49), state.profile],
                future: [], grouped: dragging,
            }};
        }
        case "undo":
        case "redo": {
            const { past, future } = state.history;
            const undo = action.type === "undo";
            const stack = undo ? past : future;
            if (!state.profile || !stack.length || state.draggingIdx !== null || state.draggingAirIdx !== null) return state;
            const profile = { ...stack[stack.length - 1] };
            // Session identity is managed by useProfileDirty, outside edit history.
            if ("device_token" in state.profile) profile.device_token = state.profile.device_token;
            return { ...state, profile, history: {
                past: undo ? past.slice(0, -1) : [...past, state.profile],
                future: undo ? [...future, state.profile] : future.slice(0, -1),
                grouped: false,
            }};
        }
        case "setField": {
            if (action.key === "profile" && typeof action.value !== "function") {
                state = { ...state, librarySource:null, history: emptyHistory, holding:false, recipeRevision: state.recipeRevision + 1 };
            }
            if ((action.key === "draggingIdx" || action.key === "draggingAirIdx") && action.value === null) {
                state = { ...state, history: { ...state.history, grouped: false } };
            }
            const prev = state[action.key];
            const next =
                typeof action.value === "function"
                    ? (action.value as (value: typeof prev) => typeof prev)(prev)
                    : action.value;
            return {
                ...state,
                [action.key]: next,
            };
        }
        case "setMany":
            return {
                ...state,
                ...action.value,
            };
        default:
            return state;
    }
}
