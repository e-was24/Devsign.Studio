import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/LandingPage";
import ElanPage from "./pages/ElanPage";
import RiskaPage from "./pages/RiskaPage";
import Visitior from "./pages/visitor";
import Shop from "./pages/Shop";
import Journey from "./pages/Journey";
import Galery from "./pages/Galery";
import AccessGate from "./components/AccessGate";
import ExpiredPage from "./pages/Expired";
import Musik from "./pages/Songs";
import { PlayerProvider } from "./context/PlayerContext";
import { ConnectProvider } from "./context/ConnectContext";
import { ConnectDock } from "./context/ConnectPanel";
import MiniPlayer from "./components/MiniPlayer";
import FirstNewYearEvent from "./newYearEvent/first/packs"

import PhotoBooth from "./pages/PhotoBooth";
import Calender from "./pages/CalendarPage";
import FolderGallery from "./pages/Foldergallery";
import ScrollToTop from "./scripts/ScrollToTop";
import "./App.css";

function App() {
  return (
    <Router>
      <ScrollToTop />
      <PlayerProvider>
        <ConnectProvider>
          <AccessGate>
            <Routes>
              <Route>
                <Route path="/" element={<Home />}>
                  <Route index element={<Visitior />} />
                  <Route path="visitor" element={<Visitior />} />
                  <Route path="galery/:slug" element={<Galery />} />
                  <Route path="elan" element={<ElanPage />} />
                  <Route path="riska" element={<RiskaPage />} />
                  <Route path="shop" element={<Shop />} />
                  <Route path="journey" element={<Journey />} />
                  <Route path="token-expired" element={<ExpiredPage />} />
                  <Route path="musik" element={<Musik />} />
                  <Route path="calender" element={<Calender />} />
                  <Route path="photo-booth" element={<PhotoBooth />} />
                  <Route path="foldergallery" element={<FolderGallery />} />
                  <Route path="foldergallery/:slug" element={<FolderGallery />} />
                  <Route path="new-year-event" element={<FirstNewYearEvent />} />
                </Route>
              </Route>
            </Routes>
          </AccessGate>
          <MiniPlayer />
          <ConnectDock />
        </ConnectProvider>
      </PlayerProvider>
    </Router>
  );
}

export default App;