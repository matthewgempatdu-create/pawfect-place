import { Outlet } from "react-router-dom";
import Navbar from "../components/navbarComponent";
import Footer from "../components/footerComponent";

export default function PublicLayout() {
  return (
    <div className="site-shell">
      <Navbar />
      <main className="site-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}