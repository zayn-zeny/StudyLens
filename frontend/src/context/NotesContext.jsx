import { createContext, useCallback, useContext, useEffect, useReducer } from "react";
import { getAllDocs } from "../services/api";
import { useToast } from "../hooks/useToast";

const NotesContext = createContext(null);

const initialState = {
  notes: [],
  activeNote: null,
  isProcessing: false,
  processingStep: 0,
};

const reducer = (state, action) => {
  switch (action.type) {
    case "SET_NOTES":
      return { ...state, notes: action.payload };
    case "SET_ACTIVE":
      return { ...state, activeNote: action.payload };
    case "UPDATE_NOTE":
      return {
        ...state,
        notes: state.notes.map((note) =>
          note.id === action.payload.id ? action.payload : note
        ),
        activeNote:
          state.activeNote?.id === action.payload.id
            ? action.payload
            : state.activeNote,
      };
    case "SET_PROCESSING":
      return { ...state, isProcessing: action.payload };
    case "SET_PROCESSING_STEP":
      return { ...state, processingStep: action.payload };
    default:
      return state;
  }
};

export function NotesProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { addToast } = useToast();

  const refreshNotes = useCallback(async () => {
    try {
      const docs = await getAllDocs();
      dispatch({ type: "SET_NOTES", payload: docs });
    } catch (error) {
      addToast(error.message, "error");
    }
  }, [addToast]);

  useEffect(() => {
    refreshNotes();
  }, [refreshNotes]);

  const setActiveNote = useCallback(
    (note) => dispatch({ type: "SET_ACTIVE", payload: note }),
    []
  );
  const updateNote = useCallback(
    (note) => dispatch({ type: "UPDATE_NOTE", payload: note }),
    []
  );
  const setProcessing = useCallback(
    (value) => dispatch({ type: "SET_PROCESSING", payload: value }),
    []
  );
  const setProcessingStep = useCallback(
    (value) => dispatch({ type: "SET_PROCESSING_STEP", payload: value }),
    []
  );

  return (
    <NotesContext.Provider
      value={{
        ...state,
        refreshNotes,
        setActiveNote,
        updateNote,
        setProcessing,
        setProcessingStep,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  const context = useContext(NotesContext);
  if (!context) {
    throw new Error("useNotes must be used within NotesProvider");
  }
  return context;
}
