import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import NotesSidebar from "./components/NotesSidebar";
import Topbar from "./components/Topbar";
import UploadPage from "./pages/UploadPage";
import DocumentViewerPage from "./pages/DocumentViewerPage";
import SearchPage from "./pages/SearchPage";

const PageWrapper = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.2 }}
  >
    {children}
  </motion.div>
);

export default function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-parchment text-slate-900">
      <NotesSidebar />
      <div className="ml-[220px] min-h-screen">
        <Topbar />
        <main className="px-8 py-6">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route
                path="/"
                element={
                  <PageWrapper>
                    <UploadPage />
                  </PageWrapper>
                }
              />
              <Route
                path="/doc/:id"
                element={
                  <PageWrapper>
                    <DocumentViewerPage />
                  </PageWrapper>
                }
              />
              <Route
                path="/search"
                element={
                  <PageWrapper>
                    <SearchPage />
                  </PageWrapper>
                }
              />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
