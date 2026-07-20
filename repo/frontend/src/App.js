import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { useEffect } from "react";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { AuthProvider } from "@/auth/AuthContext";
import { captureReferral } from "@/lib/api";
import Navbar from "@/components/layout/Navbar";
import Home from "@/pages/Home";
import Studio from "@/pages/Studio";
import Cart from "@/pages/Cart";
import Closet from "@/pages/Closet";
import SharedDesign from "@/pages/SharedDesign";
import Admin from "@/pages/Admin";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AuthCallback from "@/pages/AuthCallback";
import Affiliate from "@/pages/Affiliate";
import CookieConsent from "@/components/common/CookieConsent";

function App() {
  // Silence the benign ResizeObserver-loop notification from fabric/canvas
  useEffect(() => {
    const swallow = (e) => {
      if (
        e?.message &&
        typeof e.message === "string" &&
        e.message.includes("ResizeObserver loop")
      ) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };
    window.addEventListener("error", swallow);
    return () => window.removeEventListener("error", swallow);
  }, []);

  // Remember ?ref=CODE (affiliate link) as soon as the app loads
  useEffect(() => {
    captureReferral();
  }, []);

  return (
    <div className="App">
      <div className="grain-overlay" aria-hidden />
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/studio" element={<Studio />} />
              <Route path="/studio/:slug" element={<Studio />} />
              <Route path="/closet" element={<Closet />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/affiliate" element={<Affiliate />} />
              <Route path="/d/:shareId" element={<SharedDesign />} />
            </Routes>
            <CookieConsent />
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#0b0b0c",
            color: "#fff",
            border: "1px solid #CCFF00",
            borderRadius: 0,
            fontFamily: "'IBM Plex Mono', monospace",
          },
        }}
      />
    </div>
  );
}

export default App;
