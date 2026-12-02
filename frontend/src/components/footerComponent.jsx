import { Link } from "react-router-dom";
import { PawIcon } from "./iconsComponent";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <PawIcon className="footer__icon" />
          <div>
            <p className="footer__name">Pawfect Place</p>
            <p className="footer__tagline">Every tail deserves a pawfect place.</p>
          </div>
        </div>

        <nav className="footer__links" aria-label="Footer">
          <Link to="/">Home</Link>
          <Link to="/animals">Animals</Link>
        </nav>
      </div>

      <p className="footer__copy">
        © {new Date().getFullYear()} Pawfect Place. All rights reserved.
      </p>
    </footer>
  );
}