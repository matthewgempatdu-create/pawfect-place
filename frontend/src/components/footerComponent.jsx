import { PawIcon } from "./iconsComponent";

// Edit your shelter's details here.
const CONTACT = {
  address: "75 Lopez Jaena Street, Quezon City, Philippines",
  phone: "0956-1722-172",
  facebook: { label: "facebook.com/Pawfect Place", href: "https://facebook.com/pawfectplace" },
  instagram: { label: "pawfectplace_ph", href: "https://instagram.com/pawfectplace_ph" },
};

function ContactSvg({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function PinIcon() {
  return (
    <ContactSvg>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </ContactSvg>
  );
}

function PhoneIcon() {
  return (
    <ContactSvg>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </ContactSvg>
  );
}

function FacebookIcon() {
  return (
    <ContactSvg>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </ContactSvg>
  );
}

function InstagramIcon() {
  return (
    <ContactSvg>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </ContactSvg>
  );
}

function ContactItem({ icon, label, children }) {
  return (
    <li className="contact-item">
      <span className="contact-item__icon">{icon}</span>
      <span className="contact-item__text">
        <span className="contact-item__label">{label}</span>
        <span className="contact-item__value">{children}</span>
      </span>
    </li>
  );
}

export default function Footer() {
  return (
    <footer className="footer">
      <section className="footer__contact" aria-labelledby="footer-contact-title">
        <div className="footer__top">
          <h2 id="footer-contact-title" className="footer__heading">
            Contact info
          </h2>
        </div>

        <ul className="footer__contact-list">
          <ContactItem icon={<PinIcon />} label="Address">
            {CONTACT.address}
          </ContactItem>

          <ContactItem icon={<PhoneIcon />} label="Contact number">
            {CONTACT.phone}
          </ContactItem>

          <ContactItem icon={<FacebookIcon />} label="Facebook">
            <a href={CONTACT.facebook.href} target="_blank" rel="noopener noreferrer">
              {CONTACT.facebook.label}
            </a>
          </ContactItem>

          <ContactItem icon={<InstagramIcon />} label="Instagram">
            <a href={CONTACT.instagram.href} target="_blank" rel="noopener noreferrer">
              {CONTACT.instagram.label}
            </a>
          </ContactItem>
        </ul>
      </section>

      <div className="footer__bottom">
        <div className="footer__brand">
          <PawIcon className="footer__icon" />
          <div>
            <p className="footer__name">Pawfect Place</p>
            <p className="footer__tagline">Every tail deserves a pawfect place.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}